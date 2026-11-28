import { test } from "node:test"; import assert from "node:assert/strict";
import { CanaryRouter } from "../src/deploy/CanaryRouter";
import { buildContainer } from "../src/composition/container";
const ponds = Array.from({ length: 1000 }, (_, i) => `pond_${i}`);
test("routing is sticky per pond and close to the configured share", () => {
  const r = new CanaryRouter({ percent: 10 });
  const share = ponds.filter((p) => r.trackFor(p) === "canary").length / ponds.length;
  assert.ok(share > 0.06 && share < 0.14, `share ${share}`);
  assert.equal(r.trackFor("pond_42"), r.trackFor("pond_42"));
  assert.throws(() => new CanaryRouter({ percent: 120 }));
});
test("metric-driven rollback: a canary that needs more safety interventions goes back to 0%", () => {
  const r = new CanaryRouter({ percent: 25, minSamples: 5, maxExtraInterventionRate: 0.1 });
  for (let i = 0; i < 20; i++) r.observe("stable", i % 10 === 0 ? "REPAIRED" : "APPROVED");
  for (let i = 0; i < 4; i++) r.observe("canary", "REPAIRED");
  assert.equal(r.canaryPercent, 25);           // not enough samples yet
  r.observe("canary", "REJECTED");
  assert.equal(r.canaryPercent, 0); assert.equal(r.rolledBack, true);
  r.promote(50); assert.equal(r.canaryPercent, 0); // no re-promotion after rollback
});
test("a healthy canary can be promoted step by step", () => {
  const r = new CanaryRouter({ percent: 5, minSamples: 3 });
  for (let i = 0; i < 5; i++) { r.observe("stable", "APPROVED"); r.observe("canary", "APPROVED"); }
  r.promote(25); r.promote(50); assert.equal(r.canaryPercent, 50);
});
test("wired end to end: with 100% canary every pond uses the candidate planner", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_CANARY_PERCENT: "100" });
  const r = await c.nightlyPlanning({ farmId: "farm_01" });
  assert.equal(r.planned.length, 2);
  assert.equal(c.canary.rates().samples.canary.n, 2);
});
