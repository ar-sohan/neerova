import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
import { EnergyQuote, TariffPolicy, slotKwh } from "./TariffPolicy";
export class FlatTariff implements TariffPolicy {
  readonly name = "flat";
  constructor(private readonly perKwh: number, private readonly currency = "BDT") {}
  quote(pond: Pond, slots: AerationSlot[]): EnergyQuote {
    const kwh = slots.reduce((s, x) => s + slotKwh(pond, x.aeratorsOn), 0);
    return { kwh: round(kwh), cost: Money.of(kwh * this.perKwh, this.currency) };
  }
}
export function round(n: number): number { return Math.round(n * 100) / 100; }
