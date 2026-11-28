import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
import { EnergyQuote, TariffPolicy, slotCost, slotKwh } from "./TariffPolicy";
import { round } from "./FlatTariff";
// Bangladesh-style peak/off-peak pricing: evening peak hours cost more. Added WITHOUT editing FlatTariff.
export class TimeOfUseTariff implements TariffPolicy {
  readonly name = "time-of-use";
  constructor(private readonly offPeak: number, private readonly peak: number, private readonly peakStart: number, private readonly peakEnd: number, private readonly currency = "BDT") {}
  isPeak(hour: number): boolean { return hour >= this.peakStart && hour < this.peakEnd; }
  rateFor(hour: number): number { return this.isPeak(hour) ? this.peak : this.offPeak; }
  quote(pond: Pond, slots: AerationSlot[]): EnergyQuote {
    let kwh = 0, cost = Money.of(0, this.currency);
    for (const s of slots) { kwh += slotKwh(pond, s.aeratorsOn); cost = cost.add(slotCost(pond, s.aeratorsOn, this.rateFor(s.hour), this.currency)); }
    return { kwh: round(kwh), cost };
  }
}
