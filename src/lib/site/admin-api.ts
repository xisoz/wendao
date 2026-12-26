// 站长后台 API：/api/admin/*。纯 Request → Response，便于单测。
import type { Sql } from "../db.ts";
import {
  adminPassword, checkPassword, clientIp, COOKIE, createSession, RateLimiter, readCookie, revokeSession, sameOrigin, sessionCookie, verifySession,
} from "./admin-auth.ts";
import { createArticle, deleteArticle, getById, listAll, updateArticle, ValidationError, type ArticleInput } from "./articles-repo.ts";
import { UPLOAD_URL_RE } from "./markdown.ts";
import { deleteUpload, MAX_UPLOAD_BYTES, saveImage } from "./upload.ts";

const MAX_JSON_BYTES = 512 * 1024;

async function readBoundedBytes(req: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

async function readJsonObject(req: Request, maxBytes = MAX_JSON_BYTES): Promise<Record<string, unknown>> {
  const bytes = await readBoundedBytes(req, maxBytes);
  if (bytes === null) throw new PayloadTooLargeError();
  const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!isPlainObject(parsed)) throw new ValidationError("请求格式不正确");
  return parsed;
}

class PayloadTooLargeError extends Error {}

async function cleanupCoverIfUnused(sql: Sql, url: string | null | undefined, dir?: string): Promise<void> {
  if (!url || !UPLOAD_URL_RE.test(url)) return;
  const rows = await sql.query(
    `select 1 from articles where cover = $1 or position($1 in body) > 0 limit 1`,
    [url],
  );
  if (rows.length === 0) await deleteUpload(url, dir).catch(() => undefined);
}

export interface AdminDeps {
  getSql: () => Promise<Sql>;
  limiter: RateLimiter;
  uploadDir?: string;
}

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const globalRef = globalThis as typeof globalThis & { __wdAdminLimiter__?: RateLimiter };
export const sharedLimiter = (globalRef.__wdAdminLimiter__ ??= new RateLimiter());

export async function handleAdmin(req: Request, deps: AdminDeps): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/admin\/?/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();
  if (!adminPassword()) return json({ error: "后台未启用：请设置 ADMIN_PASSWORD 环境变量" }, 503);

  const session = verifySession(readCookie(req, COOKIE));
  const mutating = method !== "GET" && method !== "HEAD";
  if (mutating && !sameOrigin(req)) return json({ error: "来源不合法" }, 403);

  if (path === "session" && method === "GET") return json({ authed: !!session, csrf: session?.csrf ?? null });

  if (path === "login" && method === "POST") {
    const ip = clientIp(req);
    if (deps.limiter.blocked(ip)) return json({ error: "尝试次数过多，请 15 分钟后再试" }, 429);
    let body: Record<string, unknown> = {};
    try {
      body = await readJsonObject(req, 8 * 1024);
    } catch (e) {
      if (e instanceof PayloadTooLargeError) return json({ error: "请求内容过大" }, 413);
      body = {};
    }
    if (!checkPassword(body.password)) {
      deps.limiter.fail(ip);
      return json({ error: "口令不正确" }, 401);
    }
    deps.limiter.reset(ip);
    const s = createSession();
    return json({ ok: true, csrf: s.csrf }, 200, { "set-cookie": sessionCookie(req, s.token) });
  }

  if (!session) return json({ error: "请先登录" }, 401);
  if (mutating && req.headers.get("x-csrf-token") !== session.csrf) return json({ error: "CSRF 校验失败，请刷新页面" }, 403);

  if (path === "logout" && method === "POST") {
    revokeSession(readCookie(req, COOKIE));
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(req, "", 0) });
  }

  if (path === "upload" && method === "POST") {
    const maxBody = MAX_UPLOAD_BYTES + 64 * 1024;
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > maxBody) return json({ error: "图片不能超过 5MB" }, 413);
    const bytes = await readBoundedBytes(req, maxBody);
    if (bytes === null) return json({ error: "图片不能超过 5MB" }, 413);
    let file: FormDataEntryValue | null = null;
    try {
      const form = await new Response(new Uint8Array(bytes), {
        headers: { "content-type": req.headers.get("content-type") ?? "" },
      }).formData();
      file = form.get("file");
    } catch {
      return json({ error: "上传格式不正确" }, 400);
    }
    if (!file || typeof file === "string") return json({ error: "缺少文件" }, 400);
    if (file.size > MAX_UPLOAD_BYTES) return json({ error: "图片不能超过 5MB" }, 413);
    const r = await saveImage(new Uint8Array(await file.arrayBuffer()), deps.uploadDir);
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }

  const sql = await deps.getSql();
  const m = path.match(/^articles(?:\/(\d+))?$/);
  if (!m) return json({ error: "未找到" }, 404);
  const id = m[1] ? Number(m[1]) : null;
  try {
    if (id == null && method === "GET") return json({ items: await listAll(sql) });
    if (id == null && method === "POST") {
      const body = await readJsonObject(req);
      return json({ item: await createArticle(sql, body as unknown as ArticleInput) }, 201);
    }
    if (id != null && method === "GET") {
      const a = await getById(sql, id);
      return a ? json({ item: a }) : json({ error: "未找到" }, 404);
    }
    if (id != null && method === "PUT") {
      const prev = await getById(sql, id);
      const body = await readJsonObject(req);
      const a = await updateArticle(sql, id, body as unknown as ArticleInput);
      if (!a) return json({ error: "未找到" }, 404);
      if (prev?.cover && prev.cover !== a.cover) {
        await cleanupCoverIfUnused(sql, prev.cover, deps.uploadDir);
      }
      return json({ item: a });
    }
    if (id != null && method === "DELETE") {
      const prev = await getById(sql, id);
      const ok = await deleteArticle(sql, id);
      if (!ok) return json({ error: "未找到" }, 404);
      if (prev?.cover) await cleanupCoverIfUnused(sql, prev.cover, deps.uploadDir);
      return json({ ok: true });
    }
  } catch (e) {
    if (e instanceof PayloadTooLargeError) return json({ error: "请求内容过大" }, 413);
    if (e instanceof ValidationError) return json({ error: e.message }, 400);
    if (e instanceof SyntaxError) return json({ error: "请求格式不正确" }, 400);
    throw e;
  }
  return json({ error: "方法不支持" }, 405);
}
