import { test } from "node:test"; import assert from "node:assert/strict";
import { SafetyChecker } from "../src/planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "../src/planning/rules";
import { DoForecaster } from "../src/planning/DoForecaster";
import { CostMinimisingStrategy } from "../src/planning/ControlStrategy";
import { demoPond, reading } from "./support/fixtures";
// NFA FITNESS TEST (Week 8): planning + verification for 1,000 ponds must finish well inside the dusk
// window. Budget: p99 per pond < 5 ms on a laptop (the SLA is "all ponds planned within 10 minutes").
test("propose + verify for 1,000 ponds stays within the latency budget", () => {
  const checker = new SafetyChecker([new AeratorCapacityRule(), new SensorHealthRule(30), new MinForecastDoRule(new DoForecaster(), 3, 1.2)]);
  const strategy = new CostMinimisingStrategy(); const times: number[] = [];
  for (let i = 0; i < 1000; i++) {
    const ctx = { pond: demoPond(1 + (i % 4)), reading: reading(5 + (i % 30) / 10), startHour: 18, hours: 12, now: new Date("2026-12-01T18:00:00Z") };
    const t0 = performance.now(); checker.verify(strategy.plan(ctx), ctx); times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const p99 = times[Math.floor(times.length * 0.99)];
  assert.ok(p99 < 5, `p99 ${p99.toFixed(2)} ms`);
});
