import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
import { EnergyQuote, TariffPolicy, slotKwh } from "./TariffPolicy";
import { round } from "./FlatTariff";
// Bangladesh-style peak/off-peak pricing: evening peak hours cost more. Added WITHOUT editing FlatTariff.
export class TimeOfUseTariff implements TariffPolicy {
  readonly name = "time-of-use";
  constructor(private readonly offPeak: number, private readonly peak: number, private readonly peakStart: number, private readonly peakEnd: number, private readonly currency = "BDT") {}
  isPeak(hour: number): boolean { return hour >= this.peakStart && hour < this.peakEnd; }
  quote(pond: Pond, slots: AerationSlot[]): EnergyQuote {
    let kwh = 0, cost = 0;
    for (const s of slots) { const k = slotKwh(pond, s.aeratorsOn); kwh += k; cost += k * (this.isPeak(s.hour) ? this.peak : this.offPeak); }
    return { kwh: round(kwh), cost: Money.of(cost, this.currency) };
  }
}
