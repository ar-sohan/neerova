// COMPOSITION ROOT (Week 1). The ONLY file that names concrete classes (DIP). Swapping bKash for
// Nagad, or the rule-based planner for an LLM agent, is a one-line change here.
import { loadConfig } from "./shared/config";
import { ConsoleLogger } from "./shared/ConsoleLogger";
import { SystemClock } from "./shared/SystemClock";
import { SequentialIdGenerator } from "./shared/SequentialIdGenerator";
import { Money } from "./shared/Money";
import { InMemoryPondRepository } from "./ponds/InMemoryPondRepository";
import { Pond } from "./ponds/Pond";
import { PaddlewheelAerator, SolarAerator } from "./aeration/Aerator";
import { InMemoryReadingRepository } from "./monitoring/InMemoryReadingRepository";
import { ReadingValidator } from "./monitoring/ReadingValidator";
import { WaterQualityService } from "./monitoring/WaterQualityService";
import { WaterReading } from "./monitoring/WaterReading";
import { DoForecaster } from "./planning/DoForecaster";
import { CostMinimisingPlanner } from "./planning/PlanningAgent";
import { SafetyChecker } from "./planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "./planning/rules";
import { InMemoryPlanRepository } from "./planning/InMemoryPlanRepository";
import { AerationPlanService } from "./planning/AerationPlanService";
import { TimeOfUseTariff } from "./energy/TimeOfUseTariff";
import { PushChannel } from "./alerts/PushChannel";
import { SmsChannel } from "./alerts/SmsChannel";
import { AlertDispatcher } from "./alerts/AlertDispatcher";
import { BkashGateway } from "./payments/BkashGateway";
import { PaymentService } from "./payments/PaymentService";
import { FeedingPlanner } from "./feeding/FeedingPlanner";
import { PlanNightAerationUseCase } from "./app/PlanNightAerationUseCase";
import { RecordReadingUseCase } from "./app/RecordReadingUseCase";

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = new ConsoleLogger();
  const clock = new SystemClock();
  const ids = new SequentialIdGenerator();

  const ponds = new InMemoryPondRepository();
  ponds.save(new Pond("pond_01", "farm_01", "Mymensingh Pond 1", 3000, 1.5, "tilapia", 2500,
    [new PaddlewheelAerator("aer_01"), new PaddlewheelAerator("aer_02"), new PaddlewheelAerator("aer_03"), new SolarAerator("aer_04")], "+8801700000001"));

  const readings = new InMemoryReadingRepository();
  const waterQuality = new WaterQualityService(readings, new ReadingValidator(), { warningDoMgL: 4, criticalDoMgL: config.criticalDoMgL }, logger);
  const push = new PushChannel(), sms = new SmsChannel();
  const alerts = new AlertDispatcher(push, sms, logger);

  const forecaster = new DoForecaster();
  const safety = new SafetyChecker([
    new AeratorCapacityRule(),
    new SensorHealthRule(config.maxReadingAgeMin),
    new MinForecastDoRule(forecaster, config.minSafeDoMgL, config.forecastUncertainty),
  ]);
  const planNight = new PlanNightAerationUseCase(ponds, waterQuality, new CostMinimisingPlanner(), safety,
    new AerationPlanService(new InMemoryPlanRepository(), clock, ids, logger),
    new TimeOfUseTariff(config.tariffPerKwh, config.peakTariffPerKwh, config.peakStartHour, config.peakEndHour),
    alerts, clock, logger, { startHour: config.nightStartHour, hours: config.nightHours });
  const recordReading = new RecordReadingUseCase(ponds, waterQuality, alerts);

  console.log("\n=== Scenario 1: evening reading arrives, then the night plan is proposed -> verified -> approved ===");
  await recordReading.execute(new WaterReading("pond_01", "node_01", 7.0, 30, 7.6, clock.now()));
  const { plan, report, cost } = await planNight.execute({ pondId: "pond_01" });
  console.log(`agent proposal: ${plan.proposedBy}; safety verdict: ${report.verdict}`);
  for (const f of report.findings) console.log(`  finding: ${f}`);
  console.log(`approved slots: ${plan.slots.map((s) => `${String(s.hour).padStart(2, "0")}h:${s.aeratorsOn}`).join(" ")}`);
  console.log(`energy ${plan.energyKwh} kWh, cost ${cost?.toString()}`);

  console.log("\n=== Scenario 2: a critical reading alerts by push AND SMS; feeding is skipped ===");
  await recordReading.execute(new WaterReading("pond_01", "node_01", 1.6, 31, 7.2, clock.now()));
  const ration = new FeedingPlanner(ponds, readings).planDailyRation("pond_01");
  console.log(`feeding: ${ration.totalKg} kg (${ration.reason})`);
  console.log(`last SMS: ${sms.outbox[sms.outbox.length - 1]?.message}`);

  console.log("\n=== Scenario 3: monthly subscription via bKash (idempotent) ===");
  const payments = new PaymentService(new BkashGateway(), logger);
  const first = await payments.chargeSubscription("farm_01", "2026-12", Money.of(config.subscriptionFee));
  const retry = await payments.chargeSubscription("farm_01", "2026-12", Money.of(config.subscriptionFee));
  console.log(`charge ref ${first.reference}; retried ref ${retry.reference} (same => no double charge)\n`);
}
main().catch((err) => { console.error("Demo failed:", err instanceof Error ? err.message : err); process.exit(1); });
