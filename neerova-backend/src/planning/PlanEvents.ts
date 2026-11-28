import { EventBroker } from "../messaging/EventBroker";
import { Topics } from "../messaging/DomainEvents";
// OBSERVER (Week 5) — Week 6 backs the publisher with the EventBroker. Same API for the use case.
export interface PlanDecidedEvent {
  type: "plan.approved" | "plan.rejected";
  planId: string; pondId: string; pondName: string; ownerContact: string;
  verdict: "APPROVED" | "REPAIRED" | "REJECTED";
  aeratorHours: number; energyKwh: number; cost: string; findings: string[];
}
export interface PlanActivatedEvent { type: "plan.activated"; planId: string; pondId: string; pondName: string; ownerContact: string; }
export type PlanEvent = PlanDecidedEvent | PlanActivatedEvent;
export interface PlanObserver { onPlanEvent(event: PlanEvent): Promise<void>; }
export class PlanEventPublisher {
  constructor(private readonly broker: EventBroker = new EventBroker()) {}
  subscribe(o: PlanObserver): void {
    for (const t of [Topics.PlanApproved, Topics.PlanRejected, Topics.PlanActivated])
      this.broker.subscribe<PlanEvent>(t, (e) => o.onPlanEvent(e));
  }
  async publish(e: PlanEvent): Promise<void> { await this.broker.publish(e.type, e); }
}
