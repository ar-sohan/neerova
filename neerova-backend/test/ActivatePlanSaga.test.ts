import { test } from "node:test"; import assert from "node:assert/strict";
import { Saga, SagaFailedError } from "../src/app/Saga";
import { buildContainer } from "../src/composition/container";
import { reading } from "./support/fixtures";
test("Saga compensates completed steps in reverse order", async () => {
  const log: string[] = [];
  const saga = new Saga([
    { name: "a", action: async () => { log.push("a"); }, compensation: async () => { log.push("undo a"); } },
    { name: "b", action: async () => { log.push("b"); }, compensation: async () => { log.push("undo b"); } },
    { name: "c", action: async () => { throw new Error("c failed"); }, compensation: async () => { log.push("undo c"); } },
  ]);
  await assert.rejects(saga.run(), (e) => e instanceof SagaFailedError && e.failedStep === "c");
  assert.deepEqual(log, ["a", "b", "undo b", "undo a"]);
});
test("activation: success -> ACTIVE + edge schedule; edge offline -> plan CANCELLED, no schedule", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_AUTONOMY: "AUTONOMOUS" }, { now: () => new Date("2026-12-01T18:00:00Z") });
  c.waterQuality.record(reading(7));
  const ok = await c.planNight.execute({ pondId: "pond_01" });
  assert.equal((await c.activatePlan.execute(ok.plan.id)).status, "ACTIVE");
  assert.equal(c.edge.scheduleFor("pond_01")?.planId, ok.plan.id);
  const next = await c.planNight.execute({ pondId: "pond_01" });
  c.edge.setOnline(false);
  await assert.rejects(c.activatePlan.execute(next.plan.id), /compensated: activate-plan/);
  assert.equal(next.plan.status, "CANCELLED");
  assert.equal(c.edge.scheduleFor("pond_01")?.planId, ok.plan.id);
});
