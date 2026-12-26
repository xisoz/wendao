import type { AiExplainRequest, AiExplainResponse } from "./types.ts";
import { buildLocalNarrative } from "./fallback.ts";

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function isTrimmedString(v: unknown, min: number, max: number): v is string {
  if (typeof v !== "string") return false;
  const len = v.trim().length;
  return len >= min && len <= max;
}

function isStringArray(v: unknown, minItems: number, maxItems: number, minLen: number, maxLen: number): v is string[] {
  return (
    Array.isArray(v) &&
    v.length >= minItems &&
    v.length <= maxItems &&
    v.every((item) => isTrimmedString(item, minLen, maxLen))
  );
}

export function isAiExplainResponse(value: unknown): value is AiExplainResponse {
  if (!isRecord(value)) return false;
  if (!isTrimmedString(value.overview, 12, 520)) return false;
  if (!isTrimmedString(value.disclaimer, 8, 260)) return false;

  const rec = value.recommendation;
  if (!isRecord(rec) || !isTrimmedString(rec.name, 1, 32) || !isTrimmedString(rec.reason, 8, 320)) {
    return false;
  }

  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 3) return false;
  for (const item of value.items) {
    if (!isRecord(item)) return false;
    if (!isTrimmedString(item.name, 1, 32)) return false;
    if (!isTrimmedString(item.verdict, 6, 240)) return false;
    if (!isStringArray(item.strengths, 1, 3, 2, 120)) return false;
    if (!isStringArray(item.cautions, 1, 2, 2, 140)) return false;
    if (!isTrimmedString(item.bestFor, 4, 180)) return false;
  }

  const meta = value.meta;
  if (!isRecord(meta)) return false;
  if (
    meta.source !== "cloudflare-workers-ai" &&
    meta.source !== "openai-compatible" &&
    meta.source !== "local"
  ) {
    return false;
  }
  if (meta.model !== null && typeof meta.model !== "string") return false;
  if (typeof meta.cached !== "boolean") return false;
  if (typeof meta.requestId !== "string" || meta.requestId.length < 1) return false;
  if (typeof meta.latencyMs !== "number" || !Number.isInteger(meta.latencyMs) || meta.latencyMs < 0) {
    return false;
  }
  if (meta.notice !== undefined && (typeof meta.notice !== "string" || meta.notice.length > 240)) {
    return false;
  }
  return true;
}

function localResponse(
  request: AiExplainRequest,
  notice: string,
  startedAt: number,
): AiExplainResponse {
  return {
    ...buildLocalNarrative(request),
    meta: {
      source: "local",
      model: null,
      cached: false,
      requestId: `local-${Date.now()}`,
      latencyMs: Date.now() - startedAt,
      notice,
    },
  };
}

export async function requestAiExplanation(request: AiExplainRequest): Promise<AiExplainResponse> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch("/api/ai/explain", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    const payload: unknown = await response.json();
    if (!isAiExplainResponse(payload)) throw new Error("INVALID_RESPONSE");
    return payload;
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "AbortError";
    return localResponse(
      request,
      timedOut
        ? "智能解读等待时间较长，已切换到本地规则。"
        : "当前网络未能连接模型，已用本地规则完成解读。",
      startedAt,
    );
  } finally {
    window.clearTimeout(timer);
  }
}
