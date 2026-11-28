import { test } from "node:test"; import assert from "node:assert/strict";
import { retry } from "../src/resilience/retry";
test("retry: succeeds on a later attempt with exponential backoff delays", async () => {
  let n = 0; const delays: number[] = [];
  const v = await retry(async () => { if (++n < 3) throw new Error("flaky"); return "ok"; }, { attempts: 3, baseDelayMs: 10, sleep: async (ms) => { delays.push(ms); } });
  assert.equal(v, "ok"); assert.deepEqual(delays, [10, 20]);
});
test("retry: rethrows the last error when attempts run out", async () => {
  await assert.rejects(retry(async () => { throw new Error("down"); }, { attempts: 2, sleep: async () => {} }), /down/);
});
