import { Logger } from "../shared/types";
import { AerationSlot } from "../planning/AerationSlot";
import { PlanningAgent } from "../planning/PlanningAgent";
import { PlanningContext } from "../planning/PlanningContext";
import { LlmClient } from "./LlmClient";
import { ToolRegistry } from "./Tool";
import { PlanOutputGuard } from "./Guardrails";
// THE AGENT (Week 11). A ReAct loop — Thought -> Action(tool) -> Observation -> ... -> Final Answer —
// that PROPOSES a cheap, safe-looking night plan. Guardrails around it:
//   * step budget (maxSteps) — a confused model cannot loop forever or run up the bill
//   * least-privilege tools — it can look and simulate, never actuate
//   * PlanOutputGuard — malformed answers are rejected before the safety layer
//   * the deterministic SafetyChecker still verifies whatever it proposes (propose -> verify -> act)
// Any failure throws; ResilientPlanningAgent then falls back to the local strategy.
export class StepBudgetExceeded extends Error { constructor(n: number) { super(`agent exceeded its step budget (${n})`); this.name = "StepBudgetExceeded"; } }
export interface AgentTrace { steps: number; transcript: string[]; toolCalls: string[]; }
export class ReActPlanningAgent implements PlanningAgent {
  readonly name: string;
  lastTrace?: AgentTrace;
  constructor(private readonly llm: LlmClient, private readonly toolsFor: (ctx: PlanningContext) => ToolRegistry,
    private readonly guard = new PlanOutputGuard(), private readonly maxSteps = 8, private readonly logger?: Logger) {
    this.name = `react-agent(${llm.model})`;
  }
  async propose(ctx: PlanningContext): Promise<AerationSlot[]> {
    const tools = this.toolsFor(ctx);
    const transcript = [
      `You plan night aeration for pond ${ctx.pond.id}. Goal: lowest electricity cost while the PESSIMISTIC DO forecast stays safe.`,
      `You can only use these tools:\n${tools.describe()}`,
      `Reply with "Action: tool[input]" or "Final Answer: {\"slots\":[...${ctx.hours} integers...]}".`,
    ];
    for (let step = 1; step <= this.maxSteps; step++) {
      const reply = await this.llm.complete(transcript.join("\n"));
      transcript.push(reply);
      const final = reply.match(/Final Answer:\s*(\{[\s\S]*\})/);
      if (final) {
        const slots = this.guard.parse(final[1], ctx.hours, ctx.pond.aerators.length, ctx.startHour);
        this.lastTrace = { steps: step, transcript, toolCalls: tools.calls.map((c) => c.tool) };
        this.logger?.info("agent.proposed", { pondId: ctx.pond.id, steps: step, tools: this.lastTrace.toolCalls.length });
        return slots;
      }
      const action = reply.match(/Action:\s*([a-z_]+)\[(.*)\]/);
      if (!action) throw new Error("agent reply had neither an Action nor a Final Answer");
      transcript.push(`Observation: ${await tools.call(action[1], action[2])}`);
    }
    this.lastTrace = { steps: this.maxSteps, transcript, toolCalls: tools.calls.map((c) => c.tool) };
    throw new StepBudgetExceeded(this.maxSteps);
  }
}
