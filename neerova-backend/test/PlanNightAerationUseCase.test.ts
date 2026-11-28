import { test } from "node:test"; import assert from "node:assert/strict";
import { PlanNightAerationUseCase } from "../src/app/PlanNightAerationUseCase";
import { RecordReadingUseCase } from "../src/app/RecordReadingUseCase";
import { InMemoryPondRepository } from "../src/ponds/InMemoryPondRepository";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { ReadingValidator } from "../src/monitoring/ReadingValidator";
import { WaterQualityService } from "../src/monitoring/WaterQualityService";
import { CostMinimisingStrategy, StrategyPlanningAgent } from "../src/planning/ControlStrategy";
import { PlanEventPublisher } from "../src/planning/PlanEvents";
import { FarmerAlertObserver } from "../src/planning/observers/FarmerAlertObserver";
import { SafetyChecker } from "../src/planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "../src/planning/rules";
import { DoForecaster } from "../src/planning/DoForecaster";
import { AerationPlanService } from "../src/planning/AerationPlanService";
import { InMemoryPlanRepository } from "../src/planning/InMemoryPlanRepository";
import { FlatTariff } from "../src/energy/FlatTariff";
import { AlertDispatcher } from "../src/alerts/AlertDispatcher";
import { PushChannel } from "../src/alerts/PushChannel";
import { SmsChannel } from "../src/alerts/SmsChannel";
import { DefaultAlertChannelFactory } from "../src/alerts/AlertChannelFactory";
import { SequentialIdGenerator } from "../src/shared/SequentialIdGenerator";
import { demoPond, fixedClock, reading, silentLogger } from "./support/fixtures";

function build(aerators = 3) {
  const clock = fixedClock();
  const ponds = new InMemoryPondRepository(); ponds.save(demoPond(aerators));
  const wq = new WaterQualityService(new InMemoryReadingRepository(), new ReadingValidator(), { warningDoMgL: 4, criticalDoMgL: 2 }, silentLogger);
  const push = new PushChannel(), sms = new SmsChannel();
  const alerts = new AlertDispatcher(new DefaultAlertChannelFactory({ push, sms }), silentLogger);
  const events = new PlanEventPublisher(); events.subscribe(new FarmerAlertObserver(alerts));
  const safety = new SafetyChecker([new AeratorCapacityRule(), new SensorHealthRule(30), new MinForecastDoRule(new DoForecaster(), 3, 1.2)]);
  const useCase = new PlanNightAerationUseCase(ponds, wq, new StrategyPlanningAgent(new CostMinimisingStrategy()), safety,
    new AerationPlanService(new InMemoryPlanRepository(), clock, new SequentialIdGenerator(), silentLogger),
    new FlatTariff(10), events, clock, silentLogger, { startHour: 18, hours: 12 });
  return { useCase, wq, push, sms, record: new RecordReadingUseCase(ponds, wq, alerts) };
}
test("propose -> verify -> act: the agent's cheap plan is repaired, approved and priced", async () => {
  const { useCase, wq, push } = build();
  wq.record(reading(7));
  const out = await useCase.execute({ pondId: "pond_01" });
  assert.equal(out.report.verdict, "REPAIRED");
  assert.equal(out.plan.status, "APPROVED");
  assert.ok(out.cost && out.cost.amount > 0);
  assert.match(push.outbox[0].message, /approved/);
});
test("no safe plan -> plan REJECTED and a CRITICAL alert goes by push and SMS", async () => {
  const { useCase, wq, push, sms } = build(0);
  wq.record(reading(3.2));
  const out = await useCase.execute({ pondId: "pond_01" });
  assert.equal(out.plan.status, "REJECTED");
  assert.equal(push.outbox.length, 1); assert.equal(sms.outbox.length, 1);
  assert.equal(out.plan.notes.length > 0, true);
});
test("a critical reading alerts the farmer immediately", async () => {
  const { record, sms } = build();
  assert.equal(await record.execute(reading(1.5)), "CRITICAL");
  assert.match(sms.outbox[0].message, /critical/);
});
test("unknown pond fails clearly", async () => {
  await assert.rejects(build().useCase.execute({ pondId: "nope" }), /Unknown pond/);
});
