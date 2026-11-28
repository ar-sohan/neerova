import { test } from "node:test"; import assert from "node:assert/strict";
import { MinForecastDoRule } from "../src/planning/rules";
import { DoForecaster } from "../src/planning/DoForecaster";
import { nightSlots, aeratorHours } from "../src/planning/AerationSlot";
import { demoPond, reading } from "./support/fixtures";
test("an overcast night makes the safety rule demand more aeration", () => {
  const rule = new MinForecastDoRule(new DoForecaster(), 3, 1.2);
  const base = { pond: demoPond(), reading: reading(7), startHour: 18, hours: 12, now: new Date() };
  const clear = rule.evaluate(nightSlots(18, 12), { ...base, weather: { farmId: "f", nightAirTempC: 26, overcast: false, source: "t" } });
  const cloudy = rule.evaluate(nightSlots(18, 12), { ...base, weather: { farmId: "f", nightAirTempC: 26, overcast: true, source: "t" } });
  assert.ok(!clear.ok && !cloudy.ok && clear.repaired && cloudy.repaired);
  assert.ok(aeratorHours(cloudy.repaired!) > aeratorHours(clear.repaired!));
});
