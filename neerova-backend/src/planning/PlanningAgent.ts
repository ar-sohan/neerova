import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { AerationPlanBuilder } from "./AerationPlanBuilder";
// The Planning Agent sits behind an interface (DIP): it only PROPOSES a plan. It is never trusted
// to switch equipment directly — every proposal passes through the SafetyChecker first.
// Week 1 shipped a rule-based stand-in; Week 11 plugs an LLM-backed agent into the same interface.
export interface PlanningAgent {
  readonly name: string;
  propose(ctx: PlanningContext): AerationSlot[];
}
// Cost-minimising heuristic: run half the aerators only in the last few hours before dawn,
// when DO is usually lowest. Cheap — and sometimes unsafe, which is exactly why we verify it.
// Week 3: the proposal is assembled with the AerationPlanBuilder.
export class CostMinimisingPlanner implements PlanningAgent {
  readonly name = "cost-minimising-rules";
  constructor(private readonly preDawnHours = 4) {}
  propose(ctx: PlanningContext): AerationSlot[] {
    const half = Math.ceil(ctx.pond.aerators.length / 2);
    return new AerationPlanBuilder().forPond(ctx.pond.id).proposedBy(this.name)
      .startingAt(ctx.startHour).forHours(ctx.hours)
      .aerateLastHours(this.preDawnHours, half)
      .because("aerate only in the pre-dawn low")
      .build().slots.map((s) => ({ ...s }));
  }
}
