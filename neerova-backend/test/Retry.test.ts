import { test } from "node:test";
import assert from "node:assert/strict";
import { retry, backoffDelay } from "../src/resilience/retry";

const recordSleeps = () => { const waits: number[] = []; return { waits, sleep: async (ms: number) => { waits.push(ms); } }; };

test("succeeds on a later attempt, waiting base, 2×base, … in between", async () => {
  const { waits, sleep } = recordSleeps();
  let calls = 0;
  const value = await retry(async () => { if (++calls < 3) throw new Error("3G dropped"); return "ok"; }, { attempts: 4, baseDelayMs: 10, sleep });
  assert.equal(value, "ok");
  assert.equal(calls, 3);
  assert.deepEqual(waits, [10, 20]);
});

test("rethrows the last error unchanged when attempts run out", async () => {
  const { waits, sleep } = recordSleeps();
  let n = 0;
  await assert.rejects(retry(async () => { throw new Error(`down #${++n}`); }, { attempts: 3, sleep }), /down #3/);
  assert.equal(waits.length, 2);
});

test("passes the attempt number to the action", async () => {
  const seen: number[] = [];
  await retry(async (attempt) => { seen.push(attempt); if (attempt < 2) throw new Error("x"); }, { attempts: 2, sleep: async () => {} });
  assert.deepEqual(seen, [1, 2]);
});

test("shouldRetry can stop early for errors that will never succeed", async () => {
  let calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new TypeError("400 bad request"); },
    { attempts: 5, sleep: async () => {}, shouldRetry: (e) => !(e instanceof TypeError) }));
  assert.equal(calls, 1);
});

test("waits are capped at maxDelayMs and jitter stays within [delay/2, delay]", () => {
  assert.equal(backoffDelay(10, { baseDelayMs: 100, maxDelayMs: 1000 }), 1000);
  assert.equal(backoffDelay(3, { baseDelayMs: 100, jitter: true, random: () => 0 }), 200);
  assert.equal(backoffDelay(3, { baseDelayMs: 100, jitter: true, random: () => 1 }), 400);
});

test("rejects a nonsensical attempt count", async () => {
  await assert.rejects(retry(async () => 1, { attempts: 0 }), /attempts/);
});
