import { test } from "node:test"; import assert from "node:assert/strict";
import { ResilientPlanningAgent } from "../src/planning/ResilientPlanningAgent";
import { RemotePlannerClient } from "../src/planning/RemotePlannerClient";
import { StrategyPlanningAgent, TimerStrategy, CostMinimisingStrategy } from "../src/planning/ControlStrategy";
import { CircuitBreaker } from "../src/resilience/CircuitBreaker";
import { PlanningContext } from "../src/planning/PlanningContext";
import { demoPond, reading } from "./support/fixtures";
const ctx: PlanningContext = { pond: demoPond(), reading: reading(7), startHour: 18, hours: 12, now: new Date() };
test("uses the cloud planner while it is healthy", async () => {
  const cloud = new RemotePlannerClient(new CostMinimisingStrategy());
  const agent = new ResilientPlanningAgent(cloud, new StrategyPlanningAgent(new TimerStrategy()), new CircuitBreaker({ failureThreshold: 2, cooldownMs: 1000 }));
  await agent.propose(ctx); assert.equal(agent.lastSource, "primary"); assert.equal(agent.name, "cloud-planner");
});
test("cloud down -> local fallback; breaker opens and later calls skip the cloud entirely", async () => {
  const cloud = new RemotePlannerClient(new CostMinimisingStrategy()); cloud.setAvailable(false);
  const breaker = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 60_000 });
  const agent = new ResilientPlanningAgent(cloud, new StrategyPlanningAgent(new TimerStrategy()), breaker, undefined, 1);
  const slots = await agent.propose(ctx);
  assert.equal(agent.lastSource, "fallback"); assert.ok(slots.some((s) => s.aeratorsOn === 4));
  await agent.propose(ctx); assert.equal(breaker.current, "OPEN");
  const before = cloud.calls; await agent.propose(ctx);
  assert.equal(cloud.calls, before, "open breaker must not call the cloud");
});
