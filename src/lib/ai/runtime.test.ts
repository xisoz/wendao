import assert from "node:assert/strict";
import test from "node:test";
import { clientKey } from "./client-key.ts";
import { isAiExplainResponse } from "./client.ts";

// Stub cloudflare:workers when running directly under node --test
test("clientKey ignores User-Agent and trusts cf-connecting-ip", async () => {
  const r1 = new Request("https://wendao.example/api/ai/explain", {
    headers: {
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.1",
      "user-agent": "BotA/1.0",
    },
  });
  const r2 = new Request("https://wendao.example/api/ai/explain", {
    headers: {
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.2",
      "user-agent": "BotB/9.9",
    },
  });
  const r3 = new Request("https://wendao.example/api/ai/explain", {
    headers: {
      "cf-connecting-ip": "203.0.113.20",
      "user-agent": "BotA/1.0",
    },
  });
  assert.equal(await clientKey(r1), await clientKey(r2));
  assert.notEqual(await clientKey(r1), await clientKey(r3));
});

test("isAiExplainResponse validates response shape without zod", () => {
  const valid = {
    overview: "这批候选名整体均衡，字义与音律都比较稳当。",
    recommendation: { name: "林清和", reason: "读音平仄顺畅，字义清正而有分寸。" },
    items: [
      {
        name: "林清和",
        verdict: "音律与字义都比较协调。",
        strengths: ["声调起伏自然"],
        cautions: ["重名概率略需留意"],
        bestFor: "偏好温润清雅气质的家庭。",
      },
    ],
    disclaimer: "以上为传统文化参照，不构成命运结论。",
    meta: {
      source: "local",
      model: null,
      cached: false,
      requestId: "req-1",
      latencyMs: 12,
    },
  };
  assert.equal(isAiExplainResponse(valid), true);
  assert.equal(isAiExplainResponse(null), false);
  assert.equal(isAiExplainResponse({ ...valid, items: [] }), false);
  assert.equal(
    isAiExplainResponse({ ...valid, meta: { ...valid.meta, source: "unknown" } }),
    false,
  );
  assert.equal(
    isAiExplainResponse({ ...valid, meta: { ...valid.meta, latencyMs: -1 } }),
    false,
  );
});
