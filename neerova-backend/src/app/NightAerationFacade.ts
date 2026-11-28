import { SensorPort } from "../sensors/SensorPort";
import { PondRepository } from "../ponds/PondRepository";
import { PlanReader } from "../planning/PlanRepository";
import { TariffPolicy } from "../energy/TariffPolicy";
import { CostGroup, buildCostBreakdown } from "../energy/CostBreakdown";
import { NotFoundError } from "../shared/errors";
import { RecordReadingUseCase } from "./RecordReadingUseCase";
import { PlanNightAerationUseCase, PlanNightOutput } from "./PlanNightAerationUseCase";

export interface PlanTonightCommand { pondId: string; startHour?: number; hours?: number; freshReading?: boolean; }
// FACADE (Week 4). One simple door over the planning subsystem: probe (via the Adapter) -> record the
// reading -> propose/verify/act -> cost breakdown (Composite). Controllers, a nightly job, a CLI or a
// test all call planTonight() and never touch the collaborators directly — the cure for fat controllers.
export class NightAerationFacade {
  constructor(
    private readonly sensors: SensorPort,
    private readonly recordReading: RecordReadingUseCase,
    private readonly planNight: PlanNightAerationUseCase,
    private readonly plans: PlanReader,
    private readonly ponds: PondRepository,
    private readonly tariff: TariffPolicy,
  ) {}
  async planTonight(cmd: PlanTonightCommand): Promise<PlanNightOutput> {
    if (cmd.freshReading) await this.recordReading.execute(this.sensors.readNow(cmd.pondId));
    return this.planNight.execute({ pondId: cmd.pondId, startHour: cmd.startHour, hours: cmd.hours });
  }
  costBreakdown(planId: string): CostGroup {
    const plan = this.plans.findById(planId);
    if (!plan) throw new NotFoundError(`Unknown plan ${planId}`);
    const pond = this.ponds.findById(plan.pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${plan.pondId}`);
    return buildCostBreakdown(pond, plan.slots, (h) => this.tariff.rateFor(h), (h) => this.tariff.isPeak(h));
  }
}
