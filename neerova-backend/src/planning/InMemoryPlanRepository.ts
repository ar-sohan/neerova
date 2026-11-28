import { AerationPlan } from "./AerationPlan";
import { PlanRepository } from "./PlanRepository";
// Approved plans and the command log are CP data (PostgreSQL later, ADR-000).
export class InMemoryPlanRepository implements PlanRepository {
  private readonly plans = new Map<string, AerationPlan>();
  save(plan: AerationPlan): void { this.plans.set(plan.id, plan); }
  findById(id: string): AerationPlan | undefined { return this.plans.get(id); }
  findByPond(pondId: string): AerationPlan[] { return [...this.plans.values()].filter((p) => p.pondId === pondId); }
}
