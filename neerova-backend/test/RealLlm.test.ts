import { test } from "node:test";
import assert from "node:assert/strict";
import { OpenAiCompatibleLlm, BudgetedLlm, LlmBudgetExceeded, FetchLike, REACT_SYSTEM_PROMPT } from "../src/ai/OpenAiCompatibleLlm";
import { HeuristicLlm } from "../src/ai/LlmClient";
import { ReActPlanningAgent } from "../src/ai/ReActPlanningAgent";
import { planningTools } from "../src/ai/planningTools";
import { EpisodicMemory } from "../src/ai/Memory";
import { DoForecaster } from "../src/planning/DoForecaster";
import { TimeOfUseTariff } from "../src/energy/TimeOfUseTariff";
import { demoPond, reading } from "./support/fixtures";

type Call = { url: string; init: Parameters<FetchLike>[1] };
function fakeProvider(reply: (body: { messages: { role: string; content: string }[] }) => string | { status: number; text: string }) {
  const calls: Call[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const out = reply(JSON.parse(init.body ?? "{}"));
    if (typeof out !== "string") return { ok: false, status: out.status, json: async () => ({}), text: async () => out.text };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: out } }], usage: { total_tokens: 42 } }), text: async () => "" };
  };
  return { calls, fetch };
}

test("sends a chat-completions request with the system prompt, model, temperature 0 and a stop sequence", async () => {
  const { calls, fetch } = fakeProvider(() => "Thought: check history.\nAction: recall_episodes[]");
  const llm = new OpenAiCompatibleLlm({ baseUrl: "https://llm.example/v1/", apiKey: "sk-test", model: "some-model", fetch });
  assert.equal(await llm.complete("plan pond_01"), "Thought: check history.\nAction: recall_episodes[]");
  const [c] = calls;
  assert.equal(c.url, "https://llm.example/v1/chat/completions");
  assert.equal(c.init.headers.authorization, "Bearer sk-test");
  const body = JSON.parse(c.init.body!);
  assert.equal(body.model, "some-model");
  assert.equal(body.temperature, 0);
  assert.deepEqual(body.stop, ["\nObservation:"]);
  assert.deepEqual(body.messages, [{ role: "system", content: REACT_SYSTEM_PROMPT }, { role: "user", content: "plan pond_01" }]);
  assert.equal(llm.tokensUsed, 42);
});

test("a model that invents its own Observation is cut off at that point", async () => {
  const { fetch } = fakeProvider(() => "Thought: x\nAction: get_conditions[]\nObservation: {\"fake\":true}\nThought: y");
  const llm = new OpenAiCompatibleLlm({ baseUrl: "u", apiKey: "k", model: "m", fetch });
  assert.equal(await llm.complete("p"), "Thought: x\nAction: get_conditions[]");
});

test("provider errors and empty answers become exceptions (so the planner falls back)", async () => {
  const failing = new OpenAiCompatibleLlm({ baseUrl: "u", apiKey: "k", model: "m", fetch: fakeProvider(() => ({ status: 429, text: "rate limited" })).fetch });
  await assert.rejects(failing.complete("p"), /HTTP 429: rate limited/);
  const empty = new OpenAiCompatibleLlm({ baseUrl: "u", apiKey: "k", model: "m", fetch: fakeProvider(() => "   ").fetch });
  await assert.rejects(empty.complete("p"), /empty answer/);
  assert.throws(() => new OpenAiCompatibleLlm({ baseUrl: "u", apiKey: "k", model: "" }), /model name is required/);
});

test("the daily call budget stops a runaway agent and resets the next day", async () => {
  let now = new Date("2026-12-01T18:00:00Z");
  const budget = new BudgetedLlm(new HeuristicLlm(), 2, { now: () => now });
  await budget.complete("a"); await budget.complete("b");
  await assert.rejects(budget.complete("c"), LlmBudgetExceeded);
  now = new Date("2026-12-02T18:00:00Z");
  await budget.complete("d");
  assert.deepEqual(budget.usage(), { day: "2026-12-02", calls: 1, limit: 2 });
});

test("the unchanged ReAct agent plans a pond through the HTTP adapter", async () => {
  // The fake provider answers the way a well-behaved model would, by asking HeuristicLlm.
  const brain = new HeuristicLlm();
  let requests = 0;
  const fetch: FetchLike = async (_url, init) => {
    requests++;
    const text = await brain.complete(JSON.parse(init.body!).messages[1].content);
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: text } }] }), text: async () => "" };
  };
  const llm = new OpenAiCompatibleLlm({ baseUrl: "https://llm.example/v1", apiKey: "k", model: "pond-planner", fetch });
  const forecaster = new DoForecaster(), tariff = new TimeOfUseTariff(8.5, 11.5, 17, 23, "BDT"), episodes = new EpisodicMemory();
  const agent = new ReActPlanningAgent(llm, (ctx) => planningTools(ctx, { forecaster, tariff, episodes, minSafeDo: 3, uncertainty: 1.2 }));
  const ctx = { pond: demoPond(), reading: reading(6.5), now: new Date("2026-12-01T18:00:00Z"), startHour: 18, hours: 12 };
  const slots = await agent.propose(ctx);
  assert.equal(slots.length, 12);
  assert.equal(agent.name, "react-agent(pond-planner)");
  assert.ok(requests >= 3, "several ReAct steps went over HTTP");
});
