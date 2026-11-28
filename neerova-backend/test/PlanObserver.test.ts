import { test } from "node:test"; import assert from "node:assert/strict";
import { PlanEventPublisher, PlanDecidedEvent as PlanEvent, PlanObserver } from "../src/planning/PlanEvents";
import { PlanAnalyticsObserver } from "../src/planning/observers/PlanAnalyticsObserver";
const ev = (verdict: PlanEvent["verdict"]): PlanEvent => ({ type: verdict === "REJECTED" ? "plan.rejected" : "plan.approved", planId: "p", pondId: "pond_01",
  pondName: "P", ownerContact: "x", verdict, aeratorHours: 4, energyKwh: 6, cost: "51.00 BDT", findings: [] });
test("Observer: every subscriber receives each event; analytics tracks the intervention rate", async () => {
  const pub = new PlanEventPublisher(); const seen: string[] = [];
  const spy: PlanObserver = { async onPlanEvent(e) { seen.push(e.type); } };
  const analytics = new PlanAnalyticsObserver();
  pub.subscribe(spy); pub.subscribe(analytics);
  pub.subscribe({ async onPlanEvent() { throw new Error("broken observer"); } }); // isolated by the broker
  await pub.publish(ev("APPROVED")); await pub.publish(ev("REPAIRED")); await pub.publish(ev("REJECTED")); await pub.publish(ev("REPAIRED"));
  assert.deepEqual(seen, ["plan.approved", "plan.approved", "plan.rejected", "plan.approved"]);
  assert.equal(analytics.stats().interventionRate, 0.75);
});
