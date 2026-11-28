import { Logger } from "../shared/types";
import { NotFoundError, UnavailableError } from "../shared/errors";
import { PlanRepository } from "../planning/PlanRepository";
import { PondRepository } from "../ponds/PondRepository";
import { PlanEventPublisher } from "../planning/PlanEvents";
import { EdgeGateway } from "../edge/EdgeGateway";
import { IllegalTransitionError } from "../planning/PlanState";
import { AutonomyMode, assertMayActivate } from "../ai/AutonomyMode";
import { Saga, SagaFailedError } from "./Saga";
// Activating an approved plan touches three places: the plan store (cloud), the edge box (farm), and
// the farmer (event -> alert). The Saga keeps them consistent:
//   1. plan APPROVED -> ACTIVE          (compensate: cancel the plan)
//   2. push schedule to the edge box   (compensate: clear the schedule)
//   3. publish plan.activated          (last step, nothing to undo)
// If the edge box is offline in step 2, step 1 is compensated: no plan claims to run that isn't running.
export class ActivatePlanUseCase {
  constructor(private readonly plans: PlanRepository, private readonly ponds: PondRepository, private readonly edge: EdgeGateway, private readonly events: PlanEventPublisher, private readonly logger?: Logger,
    private readonly autonomy: () => AutonomyMode = () => "AUTONOMOUS") {} // Week 11: human-in-the-loop
  confirm(planId: string, by: string): { planId: string; confirmedBy: string } {
    const plan = this.plans.findById(planId);
    if (!plan) throw new NotFoundError(`Unknown plan ${planId}`);
    plan.confirmBy(by); this.plans.save(plan);
    return { planId, confirmedBy: by };
  }
  async execute(planId: string): Promise<{ planId: string; status: string }> {
    const plan = this.plans.findById(planId);
    if (!plan) throw new NotFoundError(`Unknown plan ${planId}`);
    const pond = this.ponds.findById(plan.pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${plan.pondId}`);
    if (plan.status !== "APPROVED") throw new IllegalTransitionError(plan.status, "activate"); // fail before touching the edge
    assertMayActivate(this.autonomy(), plan.confirmedBy);
    const saga = new Saga([
      { name: "activate-plan", action: async () => { plan.activate(); this.plans.save(plan); },
        compensation: async () => { plan.cancel(); this.plans.save(plan); } },
      { name: "push-edge-schedule", action: () => this.edge.pushSchedule(pond.id, plan.id, plan.slots),
        compensation: () => this.edge.clearSchedule(pond.id, plan.id) },
      { name: "notify-activated", action: () => this.events.publish({ type: "plan.activated", planId: plan.id, pondId: pond.id, pondName: pond.name, ownerContact: pond.ownerContact }),
        compensation: async () => {} },
    ], this.logger);
    try { await saga.run(); }
    catch (err) {
      if (err instanceof SagaFailedError) throw new UnavailableError(`${err.message}; compensated: ${err.compensated.join(", ") || "none"}`);
      throw err;
    }
    return { planId: plan.id, status: plan.status };
  }
}
