import { AerationSlot, nightSlots } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
// The Planning Agent sits behind an interface (DIP): it only PROPOSES a plan. It is never trusted
// to switch equipment directly — every proposal passes through the SafetyChecker first.
// Week 1 ships a rule-based stand-in; Week 11 plugs an LLM-backed agent into the same interface.
export interface PlanningAgent {
  readonly name: string;
  propose(ctx: PlanningContext): AerationSlot[];
}
// Cost-minimising heuristic: run half the aerators only in the last few hours before dawn,
// when DO is usually lowest. Cheap — and sometimes unsafe, which is exactly why we verify it.
export class CostMinimisingPlanner implements PlanningAgent {
  readonly name = "cost-minimising-rules";
  constructor(private readonly preDawnHours = 4) {}
  propose(ctx: PlanningContext): AerationSlot[] {
    const half = Math.ceil(ctx.pond.aerators.length / 2);
    return nightSlots(ctx.startHour, ctx.hours).map((s, i) =>
      i >= ctx.hours - this.preDawnHours ? { ...s, aeratorsOn: half } : s);
  }
}
