import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { RuleResult, SafetyRule } from "./SafetyRule";
import { DoForecaster } from "./DoForecaster";
import { ReadingValidator } from "../monitoring/ReadingValidator";
import { Pond } from "../ponds/Pond";

// Never ask for more aerators than the pond physically has.
export class AeratorCapacityRule implements SafetyRule {
  readonly name = "aerator-capacity";
  evaluate(slots: AerationSlot[], ctx: PlanningContext): RuleResult {
    const max = ctx.pond.aerators.length;
    if (slots.every((s) => s.aeratorsOn >= 0 && s.aeratorsOn <= max && Number.isInteger(s.aeratorsOn))) return { ok: true };
    return { ok: false, reason: `plan asks for more than ${max} aerator(s)`,
      repaired: slots.map((s) => ({ ...s, aeratorsOn: Math.min(max, Math.max(0, Math.round(s.aeratorsOn))) })) };
  }
}

// If the latest reading is stale or implausible the forecast cannot be trusted, so the only safe
// plan is the fail-safe default: every aerator on, all night.
const FUTURE_TOLERANCE_MIN = 5;
export class SensorHealthRule implements SafetyRule {
  readonly name = "sensor-health";
  constructor(private readonly maxAgeMin: number, private readonly validator = new ReadingValidator()) {}
  evaluate(slots: AerationSlot[], ctx: PlanningContext): RuleResult {
    const ageMin = (ctx.now.getTime() - ctx.reading.takenAt.getTime()) / 60000;
    // Bugfix: a reading from the future (negative age) is not trusted either.
    const healthy = ageMin >= -FUTURE_TOLERANCE_MIN && ageMin <= this.maxAgeMin && this.validator.isPlausible(ctx.reading);
    const max = ctx.pond.aerators.length;
    if (healthy || slots.every((s) => s.aeratorsOn === max)) return { ok: true };
    return { ok: false, reason: `sensor data not trustworthy (age ${Math.round(ageMin)} min) — fail-safe: all aerators on`,
      repaired: slots.map((s) => ({ ...s, aeratorsOn: max })) };
  }
}

// The core rule: the PESSIMISTIC forecast must keep DO >= the safe minimum every hour.
// Repair: switch on one more aerator in the latest hour at or before the first violation,
// and repeat. If even every aerator all night is not enough, there is no safe repair.
export class MinForecastDoRule implements SafetyRule {
  readonly name = "min-forecast-do";
  // Week 3: the minimum can come from the pond's species profile (Abstract Factory) instead of one global number.
  constructor(private readonly forecaster: DoForecaster, private readonly minSafeDo: number | ((pond: Pond) => number), private readonly uncertainty: number) {}
  // Week 9: an overcast day leaves less oxygen reserve, so the forecast becomes more pessimistic.
  overcastPenalty = 1.15;
  private min(pond: Pond): number { return typeof this.minSafeDo === "number" ? this.minSafeDo : this.minSafeDo(pond); }
  firstViolation(slots: AerationSlot[], ctx: PlanningContext): number {
    const f = this.forecaster.forecast({ startDoMgL: ctx.reading.dissolvedOxygenMgL, temperatureC: ctx.reading.temperatureC,
      pond: ctx.pond, slots, demandFactor: this.uncertainty * (ctx.weather?.overcast ? this.overcastPenalty : 1) });
    const min = this.min(ctx.pond);
    return f.findIndex((v) => v < min);
  }
  evaluate(slots: AerationSlot[], ctx: PlanningContext): RuleResult {
    let idx = this.firstViolation(slots, ctx);
    if (idx < 0) return { ok: true };
    const reason = `pessimistic forecast drops below ${this.min(ctx.pond)} mg/L at ${String(slots[idx].hour).padStart(2, "0")}:00`;
    const max = ctx.pond.aerators.length;
    const work = slots.map((s) => ({ ...s }));
    while (idx >= 0) {
      let j = idx;
      while (j >= 0 && work[j].aeratorsOn >= max) j--;
      if (j < 0) return { ok: false, reason: `${reason}; not recoverable even with all aerators running` };
      work[j].aeratorsOn++;
      idx = this.firstViolation(work, ctx);
    }
    return { ok: false, reason, repaired: work };
  }
}
