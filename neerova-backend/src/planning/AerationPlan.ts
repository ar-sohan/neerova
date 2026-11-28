import { Money } from "../shared/Money";
import { AerationSlot } from "./AerationSlot";
import { IllegalTransitionError, PlanState, PlanStatus, ProposedState } from "./PlanState";
export type { PlanStatus } from "./PlanState";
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
}
