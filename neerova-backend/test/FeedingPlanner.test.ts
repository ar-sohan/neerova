import { test } from "node:test"; import assert from "node:assert/strict";
import { FeedingPlanner } from "../src/feeding/FeedingPlanner";
import { AutoFeeder } from "../src/feeding/AutoFeeder";
import { InMemoryPondRepository } from "../src/ponds/InMemoryPondRepository";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { demoPond, reading } from "./support/fixtures";
function setup(doMgL?: number) {
  const ponds = new InMemoryPondRepository(); ponds.save(demoPond());
  const readings = new InMemoryReadingRepository(); if (doMgL !== undefined) readings.append(reading(doMgL));
  return new FeedingPlanner(ponds, readings);
}
test("normal ration = 3% of biomass", () => assert.equal(setup(6).planDailyRation("pond_01").totalKg, 75));
test("low DO halves the ration; critical DO skips feeding", () => {
  assert.equal(setup(3.5).planDailyRation("pond_01").totalKg, 37.5);
  assert.equal(setup(1.5).planDailyRation("pond_01").totalKg, 0);
});
test("ISP: the auto-feeder only dispenses and reports", () => {
  const f = new AutoFeeder(); f.dispense("pond_01", 10); f.dispense("pond_01", 5);
  assert.equal(f.totalDispensedKg("pond_01"), 15);
});
