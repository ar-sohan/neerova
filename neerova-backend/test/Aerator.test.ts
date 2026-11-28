import { test } from "node:test"; import assert from "node:assert/strict";
import { Aerator, DiffusedAirAerator, PaddlewheelAerator, SolarAerator, isPowerMetered } from "../src/aeration/Aerator";
test("LSP: every aerator is substitutable — none throws", () => {
  const all: Aerator[] = [new PaddlewheelAerator("a"), new DiffusedAirAerator("b"), new SolarAerator("c")];
  for (const a of all) { assert.ok(a.oxygenTransferKgPerHour() > 0); assert.ok(a.gridPowerKw() >= 0); assert.ok(a.describe()); }
});
test("only metered equipment exposes current readings", () => {
  assert.equal(isPowerMetered(new PaddlewheelAerator("a")), true);
  assert.equal(isPowerMetered(new SolarAerator("c")), false);
});
