import { Money } from "../shared/Money";
import { AerationSlot } from "./AerationSlot";
// SRP: the plan entity holds state and guards its own lifecycle. Week 5 replaces these manual
// status checks with the State pattern.
export type PlanStatus = "PROPOSED" | "APPROVED" | "REJECTED" | "ACTIVE" | "COMPLETED";
export class AerationPlan {
  status: PlanStatus = "PROPOSED";
  energyKwh = 0;
  cost?: Money;
  notes: string[] = [];
  constructor(
    public readonly id: string, public readonly pondId: string, public readonly proposedBy: string,
    public slots: AerationSlot[], public readonly createdAt: Date,
  ) {}
  approve(slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): void {
    if (this.status !== "PROPOSED") throw new Error(`Cannot approve a plan that is ${this.status}`);
    this.slots = slots; this.energyKwh = energyKwh; this.cost = cost; this.notes = notes; this.status = "APPROVED";
  }
  reject(reasons: string[]): void {
    if (this.status !== "PROPOSED") throw new Error(`Cannot reject a plan that is ${this.status}`);
    this.notes = reasons; this.status = "REJECTED";
  }
  activate(): void {
    if (this.status !== "APPROVED") throw new Error(`Cannot activate a plan that is ${this.status}`);
    this.status = "ACTIVE";
  }
  complete(): void {
    if (this.status !== "ACTIVE") throw new Error(`Cannot complete a plan that is ${this.status}`);
    this.status = "COMPLETED";
  }
}
