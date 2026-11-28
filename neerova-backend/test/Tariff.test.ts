import { test } from "node:test"; import assert from "node:assert/strict";
import { FlatTariff } from "../src/energy/FlatTariff";
import { TimeOfUseTariff } from "../src/energy/TimeOfUseTariff";
import { demoPond } from "./support/fixtures";
const slots = [{ hour: 18, aeratorsOn: 2 }, { hour: 2, aeratorsOn: 2 }];
test("flat tariff: 2 paddlewheels × 1.5 kW × 2 h = 6 kWh", () => {
  const q = new FlatTariff(10).quote(demoPond(), slots);
  assert.equal(q.kwh, 6); assert.equal(q.cost.amount, 60);
});
test("OCP: time-of-use prices peak hours higher without changing FlatTariff", () => {
  const q = new TimeOfUseTariff(10, 20, 17, 23).quote(demoPond(), slots);
  assert.equal(q.cost.amount, 3 * 20 + 3 * 10);
});
test("solar aerators add oxygen but no grid energy", () => {
  assert.equal(new FlatTariff(10).quote(demoPond(0), [{ hour: 1, aeratorsOn: 1 }]).kwh, 0);
});
