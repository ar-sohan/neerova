import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
import { EnergyQuote, TariffPolicy, slotCost, slotKwh } from "./TariffPolicy";
export class FlatTariff implements TariffPolicy {
  readonly name = "flat";
  constructor(private readonly perKwh: number, private readonly currency = "BDT") {}
  rateFor(): number { return this.perKwh; }
  isPeak(): boolean { return false; }
  quote(pond: Pond, slots: AerationSlot[]): EnergyQuote {
    const kwh = slots.reduce((s, x) => s + slotKwh(pond, x.aeratorsOn), 0);
    const cost = slots.reduce((sum, x) => sum.add(slotCost(pond, x.aeratorsOn, this.perKwh, this.currency)), Money.of(0, this.currency));
    return { kwh: round(kwh), cost };
  }
}
export function round(n: number): number { return Math.round(n * 100) / 100; }
