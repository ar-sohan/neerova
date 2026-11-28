import { test } from "node:test"; import assert from "node:assert/strict";
import { EventBroker } from "../src/messaging/EventBroker";
test("EDA: every subscriber of a topic receives the event; other topics do not", async () => {
  const b = new EventBroker(); const got: string[] = [];
  b.subscribe<string>("plan.approved", (p) => { got.push(`a:${p}`); });
  b.subscribe<string>("plan.approved", (p) => { got.push(`b:${p}`); });
  b.subscribe<string>("plan.rejected", (p) => { got.push(`r:${p}`); });
  await b.publish("plan.approved", "x");
  assert.deepEqual(got.sort(), ["a:x", "b:x"]);
});
test("a failing subscriber is isolated from the others and from the producer", async () => {
  const b = new EventBroker(); let ok = 0;
  b.subscribe("t", () => { throw new Error("boom"); });
  b.subscribe("t", () => { ok++; });
  await b.publish("t", {}); assert.equal(ok, 1);
});
