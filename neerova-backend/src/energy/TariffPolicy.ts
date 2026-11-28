import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
// OCP: how electricity is priced. New tariffs (e.g. a solar net-metering tariff) are new classes;
// the use case that asks for a quote never changes.
export interface EnergyQuote { kwh: number; cost: Money; }
export interface TariffPolicy {
  readonly name: string;
  quote(pond: Pond, slots: AerationSlot[]): EnergyQuote;
}
// Grid energy for one hour = sum of the grid power of the aerators running that hour.
export function slotKwh(pond: Pond, aeratorsOn: number): number {
  const best = [...pond.aerators].sort((a, b) => b.oxygenTransferKgPerHour() - a.oxygenTransferKgPerHour()).slice(0, aeratorsOn);
  return best.reduce((s, a) => s + a.gridPowerKw(), 0);
}
