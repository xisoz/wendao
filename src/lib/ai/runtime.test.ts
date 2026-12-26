import assert from "node:assert/strict";
import test from "node:test";
import { clientKey } from "./client-key.ts";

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
