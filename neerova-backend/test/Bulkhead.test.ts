import { test } from "node:test"; import assert from "node:assert/strict";
import { Bulkhead, BulkheadFullError } from "../src/resilience/Bulkhead";
import { withTimeout, TimeoutError } from "../src/resilience/timeout";
test("Bulkhead rejects calls beyond its compartment and frees slots afterwards", async () => {
  const b = new Bulkhead(2, "planner"); let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const p1 = b.execute(() => gate), p2 = b.execute(() => gate);
  await assert.rejects(b.execute(async () => 1), BulkheadFullError);
  release(); await Promise.all([p1, p2]);
  assert.equal(b.inFlight, 0); assert.equal(await b.execute(async () => 7), 7);
});
test("withTimeout fails a hung call and passes a fast one", async () => {
  await assert.rejects(withTimeout(() => new Promise(() => {}), 20), TimeoutError);
  assert.equal(await withTimeout(async () => "ok", 50), "ok");
});
