import { test } from "node:test"; import assert from "node:assert/strict";
import { CostMinimisingStrategy, StrategyPlanningAgent, ThresholdStrategy, TimerStrategy } from "../src/planning/ControlStrategy";
import { DoForecaster } from "../src/planning/DoForecaster";
import { aeratorHours } from "../src/planning/AerationSlot";
import { PlanningContext } from "../src/planning/PlanningContext";
import { demoPond, reading } from "./support/fixtures";
const ctx: PlanningContext = { pond: demoPond(), reading: reading(7), startHour: 18, hours: 12, now: new Date("2026-12-01T18:00:00Z") };
test("Strategy: timer runs every aerator 00:00–06:00", () => {
  const s = new TimerStrategy().plan(ctx);
  assert.equal(aeratorHours(s), 6 * 4);
  assert.equal(s.find((x) => x.hour === 23)?.aeratorsOn, 0);
});
test("Strategy: threshold keeps the nominal forecast above its trigger", () => {
  const f = new DoForecaster();
  const s = new ThresholdStrategy(f, 4).plan(ctx);
  assert.ok(f.forecast({ startDoMgL: 7, temperatureC: 30, pond: ctx.pond, slots: s }).every((v) => v >= 4));
});
test("the context swaps strategies at runtime; cost-minimising is cheapest", () => {
  const agent = new StrategyPlanningAgent(new TimerStrategy());
  const timer = aeratorHours(agent.propose(ctx));
  agent.setStrategy(new CostMinimisingStrategy());
  assert.equal(agent.name, "strategy:cost-minimising");
  assert.ok(aeratorHours(agent.propose(ctx)) < timer);
});
