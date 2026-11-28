import { test } from "node:test"; import assert from "node:assert/strict";
import { buildContainer } from "../src/composition/container";
test("Facade: one call probes the pond, records the reading and returns a verified plan", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off" });
  const out = await c.facade.planTonight({ pondId: "pond_01", freshReading: true });
  assert.ok(c.waterQuality.latest("pond_01"));
  assert.ok(["APPROVED", "REJECTED"].includes(out.plan.status));
  const tree = c.facade.costBreakdown(out.plan.id);
  assert.equal(tree.amount().amount, out.cost?.amount ?? 0);
});
