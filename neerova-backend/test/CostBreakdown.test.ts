import { test } from "node:test"; import assert from "node:assert/strict";
import { DiffusedAirAerator } from "../src/aeration/Aerator";
import { CostGroup, CostLineItem, buildCostBreakdown } from "../src/energy/CostBreakdown";
import { TimeOfUseTariff } from "../src/energy/TimeOfUseTariff";
import { Money } from "../src/shared/Money";
import { demoPond } from "./support/fixtures";
test("Composite: groups and leaves total the same way, recursively", () => {
  const g = new CostGroup("night").add(new CostLineItem("a", Money.of(10))).add(new CostGroup("peak").add(new CostLineItem("b", Money.of(5))));
  assert.equal(g.amount().amount, 15);
  assert.match(g.print(), /peak: 5.00 BDT/);
});
test("the plan breakdown total equals the tariff quote", () => {
  const t = new TimeOfUseTariff(8.5, 11.5, 17, 23);
  const slots = [{ hour: 18, aeratorsOn: 1 }, { hour: 2, aeratorsOn: 3 }, { hour: 3, aeratorsOn: 0 }];
  const tree = buildCostBreakdown(demoPond(), slots, (h) => t.rateFor(h), (h) => t.isPeak(h));
  assert.equal(tree.amount().amount, t.quote(demoPond(), slots).cost.amount);
  assert.equal(tree.items().length, 2); // peak + off-peak groups
});
test("breakdown and quote agree even when a leaf rounds (0.75 kW × 8.5 = 6.375)", () => {
  const t = new TimeOfUseTariff(8.5, 11.5, 17, 23);
  const pond = demoPond(1); pond.aerators.push(new DiffusedAirAerator("d1"));
  const slots = Array.from({ length: 5 }, (_, i) => ({ hour: i, aeratorsOn: 3 }));
  assert.equal(buildCostBreakdown(pond, slots, (h) => t.rateFor(h), (h) => t.isPeak(h)).amount().amount, t.quote(pond, slots).cost.amount);
});
