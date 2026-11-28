import { test } from "node:test"; import assert from "node:assert/strict";
import { buildContainer } from "../src/composition/container";
import { reading } from "./support/fixtures";
async function approvedPlan(mode: string) {
  const c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_AUTONOMY: mode }, { now: () => new Date("2026-12-01T18:00:00Z") });
  c.waterQuality.record(reading(7));
  return { c, plan: (await c.planNight.execute({ pondId: "pond_01" })).plan };
}
test("SHADOW: plans are recorded but never activated", async () => {
  const { c, plan } = await approvedPlan("shadow");
  await assert.rejects(c.activatePlan.execute(plan.id), /shadow mode/);
  assert.equal(plan.status, "APPROVED"); assert.equal(c.edge.scheduleFor("pond_01"), undefined);
});
test("SUPERVISED: activation waits for the farmer's confirmation", async () => {
  const { c, plan } = await approvedPlan("SUPERVISED");
  await assert.rejects(c.activatePlan.execute(plan.id), (e: Error & { code?: string }) => e.code === "AWAITING_HUMAN");
  c.activatePlan.confirm(plan.id, "user_01");
  assert.equal((await c.activatePlan.execute(plan.id)).status, "ACTIVE");
});
test("the mode can change at runtime (e.g. SHADOW for the first two weeks on a new farm)", async () => {
  const { c, plan } = await approvedPlan("SHADOW");
  c.autonomy.mode = "AUTONOMOUS";
  assert.equal((await c.activatePlan.execute(plan.id)).status, "ACTIVE");
});
