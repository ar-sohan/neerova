import { test } from "node:test"; import assert from "node:assert/strict";
import { SafetyChecker } from "../src/planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "../src/planning/rules";
import { DoForecaster } from "../src/planning/DoForecaster";
import { nightSlots } from "../src/planning/AerationSlot";
import { PlanningContext } from "../src/planning/PlanningContext";
import { Pond } from "../src/ponds/Pond";
import { demoPond, reading } from "./support/fixtures";
const forecaster = new DoForecaster();
const checker = new SafetyChecker([new AeratorCapacityRule(), new SensorHealthRule(30), new MinForecastDoRule(forecaster, 3, 1.2)]);
const ctx = (doMgL: number, pond: Pond = demoPond(), at?: string): PlanningContext =>
  ({ pond, reading: reading(doMgL, at), startHour: 18, hours: 12, now: new Date("2026-12-01T18:00:00Z") });

test("repairs an unsafe 'no aeration' plan so the pessimistic forecast stays >= 3 mg/L", () => {
  const c = ctx(7);
  const report = checker.verify(nightSlots(18, 12, 0), c);
  assert.equal(report.verdict, "REPAIRED");
  const f = forecaster.forecast({ startDoMgL: 7, temperatureC: 30, pond: c.pond, slots: report.slots, demandFactor: 1.2 });
  assert.ok(f.every((v) => v >= 3), `forecast ${f.join(",")}`);
});
test("approves an already-safe plan unchanged", () => {
  const all = nightSlots(18, 12, 4);
  const report = checker.verify(all, ctx(7));
  assert.equal(report.verdict, "APPROVED");
  assert.deepEqual(report.slots, all);
});
test("clamps a plan that asks for more aerators than exist", () => {
  const report = checker.verify(nightSlots(18, 12, 9), ctx(7));
  assert.ok(report.findings.some((f) => f.startsWith("aerator-capacity")));
  assert.ok(report.slots.every((s) => s.aeratorsOn <= 4));
});
test("stale sensor data forces the fail-safe: all aerators all night", () => {
  const report = checker.verify(nightSlots(18, 12, 0), ctx(7, demoPond(), "2026-12-01T15:00:00Z"));
  assert.ok(report.slots.every((s) => s.aeratorsOn === 4));
  assert.ok(report.findings[0].startsWith("sensor-health"));
});
test("rejects when even full aeration cannot keep fish safe", () => {
  const report = checker.verify(nightSlots(18, 12, 0), ctx(3.2, demoPond(0)));
  assert.equal(report.verdict, "REJECTED");
});
