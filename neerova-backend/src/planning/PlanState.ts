import { Money } from "../shared/Money";
import { AppError } from "../shared/errors";
import { AerationSlot } from "./AerationSlot";
import type { AerationPlan } from "./AerationPlan";
// STATE (Week 5). Each state class knows only its own legal transitions; illegal ones throw.
// This replaces the manual `if (status !== ...)` guards that Week 1 put in AerationPlan.
//   PROPOSED --approve--> APPROVED --activate--> ACTIVE --complete--> COMPLETED
//      |                    |                     |
//      +--reject--> REJECTED +------cancel-------> CANCELLED
export type PlanStatus = "PROPOSED" | "APPROVED" | "REJECTED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export interface PlanState {
  readonly status: PlanStatus;
  approve(plan: AerationPlan, slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): PlanState;
  reject(plan: AerationPlan, reasons: string[]): PlanState;
  activate(plan: AerationPlan): PlanState;
  complete(plan: AerationPlan): PlanState;
  cancel(plan: AerationPlan): PlanState;
}
export class IllegalTransitionError extends AppError {
  constructor(from: PlanStatus, action: string) { super(`Invalid transition: cannot ${action} a plan that is ${from}`, 409, "ILLEGAL_TRANSITION"); }
}
abstract class BaseState implements PlanState {
  abstract readonly status: PlanStatus;
  approve(_plan: AerationPlan, _slots: AerationSlot[], _kwh: number, _cost: Money, _notes: string[]): PlanState { throw new IllegalTransitionError(this.status, "approve"); }
  reject(_plan: AerationPlan, _reasons: string[]): PlanState { throw new IllegalTransitionError(this.status, "reject"); }
  activate(): PlanState { throw new IllegalTransitionError(this.status, "activate"); }
  complete(): PlanState { throw new IllegalTransitionError(this.status, "complete"); }
  cancel(): PlanState { throw new IllegalTransitionError(this.status, "cancel"); }
}
export class ProposedState extends BaseState {
  readonly status = "PROPOSED" as const;
  approve(plan: AerationPlan, slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): PlanState {
    plan.attachApproval(slots, energyKwh, cost, notes); return new ApprovedState();
  }
  reject(plan: AerationPlan, reasons: string[]): PlanState { plan.notes = reasons; return new RejectedState(); }
}
export class ApprovedState extends BaseState {
  readonly status = "APPROVED" as const;
  activate(): PlanState { return new ActiveState(); }
  cancel(): PlanState { return new CancelledState(); }
}
export class ActiveState extends BaseState {
  readonly status = "ACTIVE" as const;
  complete(): PlanState { return new CompletedState(); }
  cancel(): PlanState { return new CancelledState(); }
}
export class RejectedState extends BaseState { readonly status = "REJECTED" as const; }
export class CompletedState extends BaseState { readonly status = "COMPLETED" as const; }
export class CancelledState extends BaseState { readonly status = "CANCELLED" as const; }

/** Week 15 (persistence): rebuild the State object for a status loaded from the database. */
export function stateFor(status: PlanStatus): PlanState {
  switch (status) {
    case "PROPOSED": return new ProposedState();
    case "APPROVED": return new ApprovedState();
    case "ACTIVE": return new ActiveState();
    case "REJECTED": return new RejectedState();
    case "COMPLETED": return new CompletedState();
    case "CANCELLED": return new CancelledState();
  }
}
