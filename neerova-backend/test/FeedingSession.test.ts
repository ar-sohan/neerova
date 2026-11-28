import { test } from "node:test"; import assert from "node:assert/strict";
import { ScheduledFeedingSession, TrayCheckFeedingSession } from "../src/feeding/FeedingSession";
import { AutoFeeder } from "../src/feeding/AutoFeeder";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { reading } from "./support/fixtures";
test("Template Method: scheduled session dispenses 1/3 of the daily ration", () => {
  const r = new InMemoryReadingRepository(); r.append(reading(6)); const feeder = new AutoFeeder();
  const out = new ScheduledFeedingSession(r, feeder, () => 75, 3).run("pond_01");
  assert.equal(out.dispensedKg, 25); assert.equal(feeder.totalDispensedKg("pond_01"), 25);
});
test("the fixed oxygen check cannot be skipped by any subclass", () => {
  const r = new InMemoryReadingRepository(); r.append(reading(2.5)); const feeder = new AutoFeeder();
  assert.equal(new TrayCheckFeedingSession(r, feeder, 2, () => true).run("pond_01").skipped, true);
  assert.equal(new ScheduledFeedingSession(r, feeder, () => 75, 3).run("pond_01").skipped, true);
  assert.equal(feeder.totalDispensedKg("pond_01"), 0);
});
test("tray-check session feeds only when the tray is empty", () => {
  const r = new InMemoryReadingRepository(); r.append(reading(6)); const feeder = new AutoFeeder();
  const s = new TrayCheckFeedingSession(r, feeder, 2, () => false);
  assert.equal(s.run("pond_01").reason, "nothing to feed");
});
