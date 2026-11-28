import { Money } from "../shared/Money";
import { Pond } from "../ponds/Pond";
import { AerationSlot } from "../planning/AerationSlot";
// COMPOSITE (Week 4). Leaves (one aerator for one hour) and groups (an hour, a tariff band, the whole
// night) share ONE interface, so any node is totalled the same way — amount() recurses.
export interface CostComponent { readonly label: string; amount(): Money; }
export class CostLineItem implements CostComponent {
  constructor(public readonly label: string, private readonly value: Money) {}
  amount(): Money { return this.value; }
}
export class CostGroup implements CostComponent {
  private readonly children: CostComponent[] = [];
  constructor(public readonly label: string) {}
  add(c: CostComponent): this { this.children.push(c); return this; }
  items(): readonly CostComponent[] { return this.children; }
  amount(): Money { return this.children.reduce((sum, c) => sum.add(c.amount()), Money.of(0)); }
  print(indent = 0): string {
    const pad = "  ".repeat(indent);
    const lines = [`${pad}${this.label}: ${this.amount().toString()}`];
    for (const c of this.children) lines.push(c instanceof CostGroup ? c.print(indent + 1) : `${pad}  ${c.label}: ${c.amount().toString()}`);
    return lines.join("\n");
  }
}
// Builds Night -> {Peak, Off-peak} -> hour -> aerator line items.
export function buildCostBreakdown(pond: Pond, slots: AerationSlot[], rateFor: (hour: number) => number, isPeak: (hour: number) => boolean): CostGroup {
  const night = new CostGroup(`Night plan for ${pond.name}`);
  const peak = new CostGroup("Peak-tariff hours"), off = new CostGroup("Off-peak hours");
  const ranked = [...pond.aerators].sort((a, b) => b.oxygenTransferKgPerHour() - a.oxygenTransferKgPerHour());
  for (const s of slots) {
    if (s.aeratorsOn === 0) continue;
    const hour = new CostGroup(`${String(s.hour).padStart(2, "0")}:00`);
    for (const a of ranked.slice(0, s.aeratorsOn)) hour.add(new CostLineItem(`${a.id} (${a.describe()})`, Money.of(a.gridPowerKw() * rateFor(s.hour))));
    (isPeak(s.hour) ? peak : off).add(hour);
  }
  if (peak.items().length) night.add(peak);
  if (off.items().length) night.add(off);
  return night;
}
