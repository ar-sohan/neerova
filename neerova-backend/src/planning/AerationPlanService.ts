import { Clock, IdGenerator, Logger } from "../shared/types";
import { Money } from "../shared/Money";
import { AerationPlan } from "./AerationPlan";
import { AerationSlot } from "./AerationSlot";
import { PlanRepository } from "./PlanRepository";
// SRP: one reason to change — the plan lifecycle and its persistence. No planning, no safety, no alerts.
export class AerationPlanService {
  constructor(private readonly plans: PlanRepository, private readonly clock: Clock, private readonly ids: IdGenerator, private readonly logger: Logger) {}
  propose(pondId: string, proposedBy: string, slots: AerationSlot[]): AerationPlan {
    const plan = new AerationPlan(this.ids.next("plan"), pondId, proposedBy, slots, this.clock.now());
    this.plans.save(plan);
    this.logger.info("plan.proposed", { planId: plan.id, pondId, proposedBy });
    return plan;
  }
  approve(plan: AerationPlan, slots: AerationSlot[], energyKwh: number, cost: Money, notes: string[]): void {
    plan.approve(slots, energyKwh, cost, notes); this.plans.save(plan);
    this.logger.info("plan.approved", { planId: plan.id, energyKwh, cost: cost.toString() });
  }
  reject(plan: AerationPlan, reasons: string[]): void {
    plan.reject(reasons); this.plans.save(plan);
    this.logger.warn("plan.rejected", { planId: plan.id, reasons });
  }
  save(plan: AerationPlan): void { this.plans.save(plan); }
}
