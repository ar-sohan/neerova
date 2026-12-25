import { test } from "node:test"; import assert from "node:assert/strict";
import { HashChain } from "../src/ledger/HashChain";
import { DecisionLedger } from "../src/ledger/DecisionLedger";
import { buildContainer } from "../src/composition/container";
import { reading } from "./support/fixtures";
test("hash chain detects an edited past entry and pinpoints it", () => {
  const chain = new HashChain(); chain.append("a"); chain.append("b"); chain.append("c");
  assert.equal(chain.isValid(), true);
  chain.tamperForDemo(2, "B (edited)");
  assert.equal(chain.isValid(), false); assert.equal(chain.firstInvalid(), 2);
});
test("every plan verdict, activation and manual override lands in the decision ledger", async () => {
  const c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_AUTONOMY: "AUTONOMOUS" }, { now: () => new Date("2026-12-01T18:00:00Z") });
  c.waterQuality.record(reading(7));
  const out = await c.planNight.execute({ pondId: "pond_01" });
  await c.activatePlan.execute(out.plan.id);
  await c.override.switch("pond_01", 4);
  assert.deepEqual(c.ledger.entries("pond_01").map((d) => d.kind), ["plan.approved", "plan.activated", "override"]);
  assert.equal(c.ledger.verify().valid, true);
});
test("end-to-end IoT: node telemetry -> edge -> cloud reading; ledger stays independent", () => {
  const c = buildContainer({ NEEROVA_LOG: "off", NEEROVA_AUTONOMY: "AUTONOMOUS" });
  c.pondNodes.get("pond_02")!.sample(5.2, 29, 7.3, Date.now());
  assert.equal(c.waterQuality.latest("pond_02")?.dissolvedOxygenMgL, 5.2);
  assert.ok(new DecisionLedger().verify().valid);
});
