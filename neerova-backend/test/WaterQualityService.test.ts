import { test } from "node:test"; import assert from "node:assert/strict";
import { WaterQualityService } from "../src/monitoring/WaterQualityService";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { ReadingValidator } from "../src/monitoring/ReadingValidator";
import { WaterReading } from "../src/monitoring/WaterReading";
import { reading, silentLogger } from "./support/fixtures";
const svc = () => new WaterQualityService(new InMemoryReadingRepository(), new ReadingValidator(), { warningDoMgL: 4, criticalDoMgL: 2 }, silentLogger);
test("classifies OK / WARNING / CRITICAL by dissolved oxygen", () => {
  const s = svc();
  assert.equal(s.record(reading(6)), "OK");
  assert.equal(s.record(reading(3.5)), "WARNING");
  assert.equal(s.record(reading(1.5)), "CRITICAL");
  assert.equal(s.latest("pond_01")?.dissolvedOxygenMgL, 1.5);
});
test("rejects physically impossible readings", () => {
  assert.throws(() => svc().record(new WaterReading("pond_01", "n", 35, 30, 7, new Date())), /dissolved oxygen/);
});
