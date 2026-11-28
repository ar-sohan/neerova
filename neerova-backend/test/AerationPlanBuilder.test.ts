import { test } from "node:test"; import assert from "node:assert/strict";
import { AerationPlanBuilder } from "../src/planning/AerationPlanBuilder";
test("Builder: fluent steps produce a validated, immutable night plan", () => {
  const p = new AerationPlanBuilder().forPond("pond_01").proposedBy("farmer").startingAt(20).forHours(10)
    .aerateAt(2, 2).aerateLastHours(2, 3).because("manual override").build();
  assert.equal(p.slots.length, 10);
  assert.equal(p.slots[0].hour, 20);
  assert.equal(p.slots.find((s) => s.hour === 2)?.aeratorsOn, 2);
  assert.deepEqual(p.slots.slice(-2).map((s) => s.aeratorsOn), [3, 3]);
  assert.ok(Object.isFrozen(p.slots));
});
test("build() rejects a missing pond and out-of-window hours", () => {
  assert.throws(() => new AerationPlanBuilder().build(), /pondId/);
  assert.throws(() => new AerationPlanBuilder().forPond("p").startingAt(18).forHours(4).aerateAt(3, 1).build(), /outside/);
  assert.throws(() => new AerationPlanBuilder().startingAt(30), /0–23/);
});
