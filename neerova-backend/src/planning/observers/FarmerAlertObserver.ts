import { PlanEvent, PlanObserver } from "../PlanEvents";
import { AlertDispatcher } from "../../alerts/AlertDispatcher";
// Turns plan decisions into farmer alerts (moved out of the use case in Week 5).
export class FarmerAlertObserver implements PlanObserver {
  constructor(private readonly alerts: AlertDispatcher) {}
  async onPlanEvent(e: PlanEvent): Promise<void> {
    if (e.type === "plan.activated") {
      await this.alerts.alert("INFO", e.ownerContact, `${e.pondName}: tonight's aeration schedule is now running on your pond controller.`);
      return;
    }
    if (e.type === "plan.rejected") {
      await this.alerts.alert("CRITICAL", e.ownerContact,
        `${e.pondName}: no safe aeration plan tonight. Run ALL aerators now and stop feeding. (${e.findings.join("; ")})`);
      return;
    }
    const repaired = e.verdict === "REPAIRED" ? " (made safer by the safety layer)" : "";
    await this.alerts.alert("INFO", e.ownerContact,
      `${e.pondName}: tonight's plan approved${repaired} — ${e.aeratorHours} aerator-hours, ~${e.energyKwh} kWh, est. ${e.cost}.`);
  }
}
