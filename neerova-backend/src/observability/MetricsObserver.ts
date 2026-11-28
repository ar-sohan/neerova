import { PlanEvent, PlanObserver } from "../planning/PlanEvents";
import { MetricsRegistry } from "./MetricsRegistry";
// A third observer (Week 5 pattern): turns plan events into metrics without touching the use case.
export class MetricsObserver implements PlanObserver {
  constructor(private readonly metrics: MetricsRegistry) {}
  async onPlanEvent(e: PlanEvent): Promise<void> {
    if (e.type === "plan.activated") { this.metrics.increment("plans.activated"); return; }
    this.metrics.increment(`plans.verdict.${e.verdict.toLowerCase()}`);
  }
}
