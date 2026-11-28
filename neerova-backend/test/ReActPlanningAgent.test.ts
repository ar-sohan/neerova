import { test } from "node:test"; import assert from "node:assert/strict";
import { ReActPlanningAgent, StepBudgetExceeded } from "../src/ai/ReActPlanningAgent";
import { HeuristicLlm, LlmClient } from "../src/ai/LlmClient";
import { planningTools } from "../src/ai/planningTools";
import { EpisodicMemory } from "../src/ai/Memory";
import { GuardrailViolation, PlanOutputGuard } from "../src/ai/Guardrails";
import { DoForecaster } from "../src/planning/DoForecaster";
import { FlatTariff } from "../src/energy/FlatTariff";
import { SafetyChecker } from "../src/planning/SafetyChecker";
import { MinForecastDoRule } from "../src/planning/rules";
import { ResilientPlanningAgent } from "../src/planning/ResilientPlanningAgent";
import { StrategyPlanningAgent, TimerStrategy } from "../src/planning/ControlStrategy";
import { CircuitBreaker } from "../src/resilience/CircuitBreaker";
import { PlanningContext } from "../src/planning/PlanningContext";
import { demoPond, reading } from "./support/fixtures";
const ctx: PlanningContext = { pond: demoPond(), reading: reading(7), startHour: 18, hours: 12, now: new Date() };
const forecaster = new DoForecaster();
const tools = (episodes = new EpisodicMemory()) => (c: PlanningContext) => planningTools(c, { forecaster, tariff: new FlatTariff(8.5), episodes, minSafeDo: 3, uncertainty: 1.2 });
test("ReAct loop: uses tools, stays in budget and proposes a plan the safety layer approves unchanged", async () => {
  const agent = new ReActPlanningAgent(new HeuristicLlm(), tools());
  const slots = await agent.propose(ctx);
  assert.ok(agent.lastTrace!.steps <= 8);
  assert.deepEqual(agent.lastTrace!.toolCalls.slice(0, 2), ["recall_episodes", "get_conditions"]);
  const report = new SafetyChecker([new MinForecastDoRule(forecaster, 3, 1.2)]).verify(slots, ctx);
  assert.equal(report.verdict, "APPROVED");
});
test("episodic memory: after repaired nights the agent starts with a wider window", async () => {
  const mem = new EpisodicMemory(); mem.record({ pondId: "pond_01", at: "x", verdict: "REPAIRED", aeratorHours: 12 });
  const agent = new ReActPlanningAgent(new HeuristicLlm(), tools(mem));
  await agent.propose(ctx);
  assert.match(agent.lastTrace!.transcript.join("\n"), /last 6 hours/);
});
test("step budget: a looping model is stopped, and the resilient wrapper falls back to the local planner", async () => {
  const looping: LlmClient = { model: "loopy", complete: async () => "Thought: hmm\nAction: get_conditions[]" };
  const agent = new ReActPlanningAgent(looping, tools(), new PlanOutputGuard(), 3);
  await assert.rejects(agent.propose(ctx), StepBudgetExceeded);
  const resilient = new ResilientPlanningAgent(agent, new StrategyPlanningAgent(new TimerStrategy()), new CircuitBreaker({ failureThreshold: 3, cooldownMs: 1000 }), undefined, 1);
  await resilient.propose(ctx); assert.equal(resilient.lastSource, "fallback");
});
test("output guard rejects malformed or out-of-range answers before the safety layer", async () => {
  const g = new PlanOutputGuard();
  assert.throws(() => g.parse("not json", 12, 4, 18), GuardrailViolation);
  assert.throws(() => g.parse('{"slots":[1,2]}', 12, 4, 18), /exactly 12/);
  assert.throws(() => g.parse(`{"slots":[${Array(12).fill(9)}]}`, 12, 4, 18), /0–4/);
  const rogue: LlmClient = { model: "rogue", complete: async () => 'Final Answer: {"slots":[99]}' };
  await assert.rejects(new ReActPlanningAgent(rogue, tools()).propose(ctx), GuardrailViolation);
  const sneaky: LlmClient = { model: "sneaky", complete: async () => "Action: switch_aerators[off]" };
  await assert.rejects(new ReActPlanningAgent(sneaky, tools()).propose(ctx), /Unknown tool: switch_aerators/);
});
