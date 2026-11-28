import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
// OCP (owner: Md Arif Shahriar). The SafetyChecker is CLOSED for modification but OPEN for
// extension: a new safety concern is a new SafetyRule class + one line in the wiring.
export type RuleResult =
  | { ok: true }
  | { ok: false; reason: string; repaired?: AerationSlot[] }; // repaired = a safe alternative
export interface SafetyRule {
  readonly name: string;
  evaluate(slots: AerationSlot[], ctx: PlanningContext): RuleResult;
}
