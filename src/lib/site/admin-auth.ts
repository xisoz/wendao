// 站长后台鉴权：ADMIN_PASSWORD 环境变量 + HMAC 签名会话 Cookie + 登录限速 + CSRF。
// 本应用的 better-auth 走联合登录且默认关闭，单人站长后台用独立口令更稳妥。
import { createHash, createHmac, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";

export const COOKIE = "wd_admin";
export const SESSION_TTL_MS = 7 * 24 * 3600e3;
const env = (k: string) => process.env[k]?.trim() || undefined;
const derivedKeyCache = new Map<string, string>();
const revokedNonces = new Map<string, number>();

export function adminPassword(): string | undefined {
  return env("ADMIN_PASSWORD");
}

function secret(): string | null {
  const s = env("ADMIN_SESSION_SECRET");
  if (s) return s;
  const pw = adminPassword();
  if (!pw) return null;
  // 未单独设置时由口令经 PBKDF2 派生：改口令即令旧会话全部失效，并增加离线猜解成本
  let derived = derivedKeyCache.get(pw);
  if (!derived) {
    derived = pbkdf2Sync(pw, "wendao-admin-session-v2", 100_000, 32, "sha256").toString("hex");
    if (derivedKeyCache.size > 4) derivedKeyCache.clear();
    derivedKeyCache.set(pw, derived);
  }
  return derived;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const hmac = (key: string, data: string) => createHmac("sha256", key).update(data).digest("base64url");

export function safeEq(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

export function checkPassword(input: unknown): boolean {
  const pw = adminPassword();
  return !!pw && typeof input === "string" && safeEq(input, pw);
}

export function createSession(now = Date.now()): { token: string; csrf: string } {
  const key = secret();
  if (!key) throw new Error("ADMIN_PASSWORD 未配置");
  const nonce = randomBytes(16).toString("hex");
  const payload = b64(JSON.stringify({ n: nonce, e: now + SESSION_TTL_MS }));
  return { token: `${payload}.${hmac(key, payload)}`, csrf: hmac(key, `csrf:${nonce}`) };
}

function pruneRevoked(now: number) {
  for (const [nonce, exp] of revokedNonces) {
    if (exp < now) revokedNonces.delete(nonce);
  }
}

/** 立即吊销当前实例中的会话令牌（登出使用）。 */
export function revokeSession(token: string | undefined, now = Date.now()): void {
  const key = secret();
  if (!key || !token) return;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEq(sig, hmac(key, payload))) return;
  try {
    const { n, e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { n: string; e: number };
    if (typeof n !== "string" || typeof e !== "number" || e < now) return;
    pruneRevoked(now);
    revokedNonces.set(n, e);
    if (revokedNonces.size > 10_000) {
      for (const nonce of revokedNonces.keys()) {
        revokedNonces.delete(nonce);
        if (revokedNonces.size <= 5_000) break;
      }
    }
  } catch {
    // ignore malformed token
  }
}

/** 校验会话；成功返回对应的 CSRF 令牌。 */
export function verifySession(token: string | undefined, now = Date.now()): { csrf: string } | null {
  const key = secret();
  if (!key || !token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEq(sig, hmac(key, payload))) return null;
  try {
    const { n, e } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { n: string; e: number };
    if (typeof e !== "number" || e < now || typeof n !== "string") return null;
    if (revokedNonces.has(n)) return null;
    return { csrf: hmac(key, `csrf:${n}`) };
  } catch {
    return null;
  }
}

export function readCookie(req: Request, name = COOKIE): string | undefined {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) {
      try {
        return decodeURIComponent(part.slice(i + 1));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function sessionCookie(req: Request, token: string, maxAgeSec = SESSION_TTL_MS / 1000): string {
  const secure = new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure ? "; Secure" : ""}`;
}

/** 同源检查：拒绝 cross-site，不信任 x-forwarded-host，并核对 Origin/Referer 协议与主机。 */
export function sameOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const source = req.headers.get("origin") || req.headers.get("referer");
  if (!source) return true;
  try {
    const reqUrl = new URL(req.url);
    const candidate = new URL(source);
    if (candidate.host !== reqUrl.host) return false;
    const forwardedHttps = req.headers.get("x-forwarded-proto") === "https";
    return candidate.protocol === reqUrl.protocol || (candidate.protocol === "https:" && forwardedHttps);
  } catch {
    return false;
  }
}

// 登录限速：每个 IP 15 分钟内最多 5 次失败
export const RATE_WINDOW_MS = 15 * 60e3;
export const RATE_MAX_FAILS = 5;
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private max: number;
  private windowMs: number;
  constructor(max = RATE_MAX_FAILS, windowMs = RATE_WINDOW_MS) {
    this.max = max;
    this.windowMs = windowMs;
  }
  private recent(key: string, now: number) {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    this.hits.set(key, list);
    return list;
  }
  blocked(key: string, now = Date.now()) {
    return this.recent(key, now).length >= this.max;
  }
  fail(key: string, now = Date.now()) {
    this.recent(key, now).push(now);
    if (this.hits.size > 10000) {
      for (const [k, times] of this.hits) {
        const active = times.filter((t) => now - t < this.windowMs);
        if (active.length === 0) this.hits.delete(k);
        else this.hits.set(k, active);
      }
      if (this.hits.size > 10000) {
        // 先清理未达封禁阈值的 IP，防止攻击者用海量一次性 IP 挤掉已封禁记录
        for (const [k, times] of this.hits) {
          if (times.length < this.max) {
            this.hits.delete(k);
            if (this.hits.size <= 9000) break;
          }
        }
      }
      if (this.hits.size > 10000) {
        let removed = 0;
        for (const k of this.hits.keys()) {
          this.hits.delete(k);
          if (++removed >= 1000) break;
        }
      }
    }
  }
  reset(key: string) {
    this.hits.delete(key);
  }
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0] ??
    "local"
  ).trim() || "local";
}
