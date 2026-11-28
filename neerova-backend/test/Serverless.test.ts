import { test } from "node:test"; import assert from "node:assert/strict";
import { alertFanoutHandler, nightlyPlanningHandler } from "../src/serverless/handlers";
import { buildContainer } from "../src/composition/container";
test("nightly handler plans every pond of a farm from fresh probe readings", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off" });
  const r = await c.nightlyPlanning({ farmId: "farm_01" });
  assert.equal(r.planned.length, 2); assert.equal(r.failed.length, 0);
  assert.ok(r.planned.every((p) => ["APPROVED", "REJECTED"].includes(p.status)));
});
test("one failing pond is reported without blocking the others", async () => {
  const h = nightlyPlanningHandler({ findByFarm: () => [{ id: "a" }, { id: "b" }] }, {
    planTonight: async ({ pondId }) => { if (pondId === "a") throw new Error("probe offline"); return { plan: { id: "p", status: "APPROVED" }, report: { verdict: "APPROVED" } }; } });
  const r = await h({ farmId: "f" });
  assert.deepEqual(r.failed, [{ pondId: "a", error: "probe offline" }]); assert.equal(r.planned.length, 1);
});
test("SQS alert fan-out returns only the failed message ids for retry", async () => {
  const h = alertFanoutHandler({ alert: async (_s, to) => { if (to === "bad") throw new Error("twilio 503"); } });
  const out = await h({ Records: [{ messageId: "1", severity: "CRITICAL", to: "+880", text: "x" }, { messageId: "2", severity: "INFO", to: "bad", text: "y" }] });
  assert.deepEqual(out.batchItemFailures, [{ itemIdentifier: "2" }]);
});
