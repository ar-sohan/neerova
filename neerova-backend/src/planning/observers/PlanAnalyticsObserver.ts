import { PlanEvent, PlanObserver } from "../PlanEvents";
// A second, independent observer — added without touching the publisher or the alert observer.
// Counts how often the safety layer had to step in: the key research metric (RQ2).
export class PlanAnalyticsObserver implements PlanObserver {
  private readonly counts = { approved: 0, repaired: 0, rejected: 0 };
  private energyKwh = 0;
  async onPlanEvent(e: PlanEvent): Promise<void> {
    if (e.type === "plan.activated") return;
    if (e.verdict === "APPROVED") this.counts.approved++;
    else if (e.verdict === "REPAIRED") this.counts.repaired++;
    else this.counts.rejected++;
    this.energyKwh += e.energyKwh;
  }
  stats() { return { ...this.counts, interventionRate: this.rate(), energyKwh: Math.round(this.energyKwh * 100) / 100 }; }
  private rate(): number { const n = this.counts.approved + this.counts.repaired + this.counts.rejected; return n ? (this.counts.repaired + this.counts.rejected) / n : 0; }
}
