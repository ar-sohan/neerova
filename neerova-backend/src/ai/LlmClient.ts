// The language-model port. Production: a hosted LLM API behind this interface (and behind the Week 6/8
// resilience stack). Tests and demos use HeuristicLlm — a deterministic stand-in that speaks the same
// ReAct protocol, so the agent loop, tools, budget and guardrails are exercised without network or cost.
export interface LlmClient { readonly model: string; complete(prompt: string): Promise<string>; }

// Protocol the agent expects back each turn:
//   "Thought: ...\nAction: <tool>[<input>]"   or   "Thought: ...\nFinal Answer: {\"slots\":[...]}"
export class HeuristicLlm implements LlmClient {
  readonly model = "heuristic-react-v1";
  async complete(prompt: string): Promise<string> {
    const obs = [...prompt.matchAll(/^Observation: (.*)$/gm)].map((m) => m[1]);
    const lastForecast = [...prompt.matchAll(/^Action: forecast_do\[(.*)\]$/gm)].pop()?.[1];
    if (obs.length === 0) return "Thought: First I check how previous nights went for this pond.\nAction: recall_episodes[]";
    if (obs.length === 1) return "Thought: Now I need tonight's starting conditions.\nAction: get_conditions[]";
    const cond = JSON.parse(obs[1]) as { aerators: number; hours: number; overcast: boolean };
    if (!lastForecast) {
      const episodes = JSON.parse(obs[0]) as { verdict: string }[];
      const repairedBefore = episodes.some((e) => e.verdict !== "APPROVED");
      const window = repairedBefore || cond.overcast ? 6 : 4;
      return `Thought: Cheapest idea: ${Math.ceil(cond.aerators / 2)} aerator(s) for the last ${window} hours. Let me test it.\nAction: forecast_do[${candidate(cond.hours, window, Math.ceil(cond.aerators / 2)).join(",")}]`;
    }
    const result = JSON.parse(obs[obs.length - 1]) as { firstBelow: number };
    const slots = lastForecast.split(",").map(Number);
    if (result.firstBelow < 0) return `Thought: The pessimistic forecast stays safe all night. Done.\nFinal Answer: {"slots":[${slots.join(",")}]}`;
    const k = Math.max(...slots), window = slots.filter((s) => s > 0).length, windowStart = cond.hours - window;
    // Crash before aeration starts -> start earlier (cheap). Crash inside the window -> one more aerator.
    if (result.firstBelow < windowStart)
      return `Thought: DO falls too low at slot ${result.firstBelow}, before aeration starts. I will start earlier.\nAction: forecast_do[${candidate(cond.hours, cond.hours - result.firstBelow, k).join(",")}]`;
    const next = k < cond.aerators ? candidate(cond.hours, window, k + 1) : candidate(cond.hours, Math.min(cond.hours, window + 2), k);
    return `Thought: DO still falls too low at slot ${result.firstBelow}. I will run more aerators.\nAction: forecast_do[${next.join(",")}]`;
  }
}
function candidate(hours: number, window: number, k: number): number[] {
  return Array.from({ length: hours }, (_, i) => (i >= hours - window ? k : 0));
}
