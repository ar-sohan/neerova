import { test } from "node:test"; import assert from "node:assert/strict";
import { LegacyProbeSdk } from "../src/sensors/LegacyProbeSdk";
import { LegacyProbeAdapter, saturationMgL } from "../src/sensors/LegacyProbeAdapter";
import { fixedClock } from "./support/fixtures";
test("Adapter converts °F -> °C and % saturation -> mg/L behind SensorPort", () => {
  const sdk = new LegacyProbeSdk(); sdk.setDevice("AQS-1", 100, 86, 7.4);
  const r = new LegacyProbeAdapter(sdk, { pond_01: "AQS-1" }, fixedClock()).readNow("pond_01");
  assert.equal(r.temperatureC, 30);
  assert.ok(Math.abs(r.dissolvedOxygenMgL - saturationMgL(30)) < 0.01);
  assert.ok(r.dissolvedOxygenMgL > 7.4 && r.dissolvedOxygenMgL < 7.7);
  assert.equal(r.sensorId, "AQS-1");
});
test("a pond without a probe is a clear NOT_FOUND", () => {
  assert.throws(() => new LegacyProbeAdapter(new LegacyProbeSdk(), {}, fixedClock()).readNow("pond_09"), /No probe/);
});
