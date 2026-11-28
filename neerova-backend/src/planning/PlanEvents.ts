// OBSERVER (Week 5). The use case PUBLISHES what happened to a plan; any number of observers react
// (alert the farmer, update analytics, pause feeding...). Adding a reaction = adding a subscriber,
// the use case is never edited. Week 6 backs this publisher with an event broker.
export interface PlanDecidedEvent {
  type: "plan.approved" | "plan.rejected";
  planId: string; pondId: string; pondName: string; ownerContact: string;
  verdict: "APPROVED" | "REPAIRED" | "REJECTED";
  aeratorHours: number; energyKwh: number; cost: string; findings: string[];
}
export type PlanEvent = PlanDecidedEvent;
export interface PlanObserver { onPlanEvent(event: PlanEvent): Promise<void>; }
export class PlanEventPublisher {
  private readonly observers: PlanObserver[] = [];
  subscribe(o: PlanObserver): void { this.observers.push(o); }
  async publish(e: PlanEvent): Promise<void> { for (const o of this.observers) await o.onPlanEvent(e); }
  count(): number { return this.observers.length; }
}
