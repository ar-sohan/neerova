import { NotFoundError, UnavailableError } from "../shared/errors";
import { Clock, Logger } from "../shared/types";
import { Money } from "../shared/Money";
import { PondRepository } from "../ponds/PondRepository";
import { WaterQualityService } from "../monitoring/WaterQualityService";
import { PlanningAgent } from "../planning/PlanningAgent";
import { SafetyChecker, SafetyReport } from "../planning/SafetyChecker";
import { AerationPlanService } from "../planning/AerationPlanService";
import { AerationPlan } from "../planning/AerationPlan";
import { PlanningContext } from "../planning/PlanningContext";
import { aeratorHours } from "../planning/AerationSlot";
import { TariffPolicy } from "../energy/TariffPolicy";
import { WeatherPort } from "../weather/WeatherPort";
import { PlanEventPublisher } from "../planning/PlanEvents";

export interface PlanNightInput { pondId: string; startHour?: number; hours?: number; }
export interface PlanNightOutput { plan: AerationPlan; report: SafetyReport; cost?: Money; energyKwh?: number; }

// The central scenario: PROPOSE -> VERIFY -> ACT. Orchestrates single-responsibility services; it
// contains no planning maths, no safety rules and no pricing itself — each is an injected abstraction.
export class PlanNightAerationUseCase {
  constructor(
    private readonly ponds: PondRepository,
    private readonly waterQuality: WaterQualityService,
    private readonly agent: PlanningAgent,
    private readonly safety: SafetyChecker,
    private readonly plans: AerationPlanService,
    private readonly tariff: TariffPolicy,
    private readonly events: PlanEventPublisher,   // Week 5: Observer, not a direct alert dispatcher
    private readonly clock: Clock,
    private readonly logger: Logger,
    private readonly defaults: { startHour: number; hours: number },
    private readonly weather?: WeatherPort,         // Week 9: cached weather (optional)
  ) {}

  async execute(input: PlanNightInput): Promise<PlanNightOutput> {
    const pond = this.ponds.findById(input.pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${input.pondId}`);
    const reading = this.waterQuality.latest(pond.id);
    if (!reading) throw new UnavailableError(`No water reading yet for pond ${pond.id}`);

    const ctx: PlanningContext = { pond, reading, now: this.clock.now(),
      startHour: input.startHour ?? this.defaults.startHour, hours: input.hours ?? this.defaults.hours };
    if (this.weather) {
      try { ctx.weather = await this.weather.tonight(pond.farmId); }
      catch (err) { this.logger.warn("weather.unavailable", { farmId: pond.farmId }); } // plan without it; the rule stays pessimistic
    }

    const proposal = await this.agent.propose(ctx);                       // 1. the agent proposes
    const plan = this.plans.propose(pond.id, this.agent.name, proposal);
    const report = this.safety.verify(proposal, ctx);               // 2. plain code verifies

    if (report.verdict === "REJECTED") {                            // 3a. no safe plan exists
      this.plans.reject(plan, report.findings);
      await this.events.publish({ type: "plan.rejected", planId: plan.id, pondId: pond.id, pondName: pond.name, ownerContact: pond.ownerContact,
        verdict: report.verdict, aeratorHours: 0, energyKwh: 0, cost: "-", findings: report.findings });
      return { plan, report };
    }
    const { kwh, cost } = this.tariff.quote(pond, report.slots);    // 3b. approve and price it
    this.plans.approve(plan, report.slots, kwh, cost, report.findings);
    // Publish a domain event; observers alert the farmer, update analytics, ...
    await this.events.publish({ type: "plan.approved", planId: plan.id, pondId: pond.id, pondName: pond.name, ownerContact: pond.ownerContact,
      verdict: report.verdict, aeratorHours: aeratorHours(report.slots), energyKwh: kwh, cost: cost.toString(), findings: report.findings });
    this.logger.info("plan.ready", { planId: plan.id, verdict: report.verdict });
    return { plan, report, cost, energyKwh: kwh };
  }
}
