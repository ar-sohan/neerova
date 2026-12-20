import { Money } from "../shared/Money";
import { AerationSlot } from "./AerationSlot";
import { IllegalTransitionError, PlanState, PlanStatus, ProposedState, stateFor } from "./PlanState";
export type { PlanStatus } from "./PlanState";
/** Week 15: a plain-data copy of a plan, used to store it in PostgreSQL and load it back. */
export interface PlanSnapshot {
  id: string; pondId: string; proposedBy: string; status: PlanStatus; slots: AerationSlot[]; createdAt: string;
  energyKwh: number; cost?: { amount: number; currency: string }; notes: string[]; confirmedBy?: string;
}
// The plan entity delegates every lifecycle action to its current State object (Week 5).
export class AerationPlan {
  private state: PlanState = new ProposedState();
  energyKwh = 0;
  cost?: Money;
  notes: string[] = [];
  confirmedBy?: string; // Week 11: human-in-the-loop confirmation (SUPERVISED mode)
  constructor(
    public readonly id: string, public readonly pondId: string, public readonly proposedBy: string,
    public slots: AerationSlot[], public readonly createdAt: Date,
  ) {}
  get status(): PlanStatus { return this.state.status; }
  approve(slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): void { this.state = this.state.approve(this, slots, energyKwh, cost, notes); }
  reject(reasons: string[]): void { this.state = this.state.reject(this, reasons); }
  activate(): void { this.state = this.state.activate(this); }
  complete(): void { this.state = this.state.complete(this); }
  cancel(): void { this.state = this.state.cancel(this); }
  confirmBy(who: string): void {
    if (this.status !== "APPROVED") throw new IllegalTransitionError(this.status, "confirm");
    this.confirmedBy = who;
  }
  /** Called only by ProposedState.approve. */
  attachApproval(slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): void {
    this.slots = slots; this.energyKwh = energyKwh; this.cost = cost; this.notes = notes;
  }
  /** Week 15: plain data for storage. The State object itself is never stored, only its status. */
  toSnapshot(): PlanSnapshot {
    return { id: this.id, pondId: this.pondId, proposedBy: this.proposedBy, status: this.status, slots: this.slots.map((s) => ({ ...s })),
      createdAt: this.createdAt.toISOString(), energyKwh: this.energyKwh, cost: this.cost && { amount: this.cost.amount, currency: this.cost.currency },
      notes: [...this.notes], confirmedBy: this.confirmedBy };
  }
  /** Week 15: rebuild a plan loaded from storage, in the same lifecycle state it was saved in. */
  static restore(s: PlanSnapshot): AerationPlan {
    const plan = new AerationPlan(s.id, s.pondId, s.proposedBy, s.slots.map((x) => ({ ...x })), new Date(s.createdAt));
    plan.state = stateFor(s.status);
    plan.energyKwh = s.energyKwh;
    plan.cost = s.cost ? Money.of(s.cost.amount, s.cost.currency) : undefined;
    plan.notes = [...s.notes];
    plan.confirmedBy = s.confirmedBy;
    return plan;
  }
}
