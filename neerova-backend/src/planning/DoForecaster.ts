import { Pond } from "../ponds/Pond";
import { AerationSlot } from "./AerationSlot";
// A small physics-guided "pond twin". Predicts dissolved oxygen (mg/L) at the end of each hour.
//   demand  = (fish respiration + water-column respiration) × temperature factor × uncertainty
//   supply  = Σ SOTR of the aerators running × field efficiency ÷ pond volume
// Deterministic and dependency-free, so the safety layer can be unit-tested exactly.
export interface ForecastInput { startDoMgL: number; temperatureC: number; pond: Pond; slots: AerationSlot[]; demandFactor?: number; }
export class DoForecaster {
  constructor(
    private readonly fishRespMgPerKgHour = 300,
    private readonly waterColumnMgLHour = 0.3,
    private readonly fieldEfficiency = 0.75,
    private readonly saturationMgL = 7.8,
  ) {}
  hourlyDemandMgL(pond: Pond, temperatureC: number, demandFactor = 1): number {
    const tempFactor = Math.pow(1.07, temperatureC - 28);
    const fish = (pond.biomassKg * this.fishRespMgPerKgHour) / pond.volumeLitres();
    return (fish + this.waterColumnMgLHour) * tempFactor * demandFactor;
  }
  hourlySupplyMgL(pond: Pond, aeratorsOn: number): number {
    const best = [...pond.aerators].sort((a, b) => b.oxygenTransferKgPerHour() - a.oxygenTransferKgPerHour()).slice(0, aeratorsOn);
    const kg = best.reduce((s, a) => s + a.oxygenTransferKgPerHour(), 0);
    return (kg * 1e6 * this.fieldEfficiency) / pond.volumeLitres();
  }
  forecast(input: ForecastInput): number[] {
    const demand = this.hourlyDemandMgL(input.pond, input.temperatureC, input.demandFactor ?? 1);
    let level = input.startDoMgL;
    return input.slots.map((slot) => {
      level = clamp(level - demand + this.hourlySupplyMgL(input.pond, slot.aeratorsOn), 0, this.saturationMgL);
      return Math.round(level * 100) / 100;
    });
  }
}
function clamp(v: number, lo: number, hi: number): number { return Math.min(hi, Math.max(lo, v)); }
