import { test } from "node:test"; import assert from "node:assert/strict";
import { AerationPlan } from "../src/planning/AerationPlan";
import { IllegalTransitionError } from "../src/planning/PlanState";
import { Money } from "../src/shared/Money";
const mk = () => new AerationPlan("plan_1", "pond_01", "test", [], new Date());
test("State: PROPOSED -> APPROVED -> ACTIVE -> COMPLETED", () => {
  const p = mk();
  p.approve([{ hour: 0, aeratorsOn: 1 }], 1.5, Money.of(12), []); assert.equal(p.status, "APPROVED");
  assert.equal(p.slots.length, 1);
  p.activate(); assert.equal(p.status, "ACTIVE");
  p.complete(); assert.equal(p.status, "COMPLETED");
});
test("illegal transitions throw; rejected and completed plans are final", () => {
  const p = mk();
  assert.throws(() => p.activate(), IllegalTransitionError);
  p.reject(["unsafe"]); assert.equal(p.status, "REJECTED");
  assert.throws(() => p.approve([], 0, Money.of(0), []), /cannot approve a plan that is REJECTED/);
  const q = mk(); q.approve([], 0, Money.of(0), []); q.cancel(); assert.equal(q.status, "CANCELLED");
  assert.throws(() => q.activate(), IllegalTransitionError);
});
