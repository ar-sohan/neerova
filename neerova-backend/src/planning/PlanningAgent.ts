import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
// The Planning Agent sits behind an interface (DIP): it only PROPOSES a plan. It is never trusted
// to switch equipment directly — every proposal passes through the SafetyChecker first.
// Week 5: the rule-based planner became StrategyPlanningAgent + ControlStrategy (ControlStrategy.ts).
// Week 11 plugs an LLM-backed agent into this same interface.
export interface PlanningAgent {
  readonly name: string;
  propose(ctx: PlanningContext): AerationSlot[];
}
