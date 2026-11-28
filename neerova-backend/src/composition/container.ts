import { Express } from "express";
import { AppConfig, loadConfig } from "../shared/config";
import { Clock, Logger } from "../shared/types";
import { ConsoleLogger, NullLogger } from "../shared/ConsoleLogger";
import { SystemClock } from "../shared/SystemClock";
import { SequentialIdGenerator } from "../shared/SequentialIdGenerator";
import { InMemoryPondRepository } from "../ponds/InMemoryPondRepository";
import { PondRepository } from "../ponds/PondRepository";
import { InMemoryReadingRepository } from "../monitoring/InMemoryReadingRepository";
import { ReadingValidator } from "../monitoring/ReadingValidator";
import { WaterQualityService } from "../monitoring/WaterQualityService";
import { DoForecaster } from "../planning/DoForecaster";
import { CostMinimisingPlanner } from "../planning/PlanningAgent";
import { SafetyChecker } from "../planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "../planning/rules";
import { InMemoryPlanRepository } from "../planning/InMemoryPlanRepository";
import { AerationPlanService } from "../planning/AerationPlanService";
import { TimeOfUseTariff } from "../energy/TimeOfUseTariff";
import { PushChannel } from "../alerts/PushChannel";
import { SmsChannel } from "../alerts/SmsChannel";
import { AlertDispatcher } from "../alerts/AlertDispatcher";
import { DefaultAlertChannelFactory } from "../alerts/AlertChannelFactory";
import { speciesProfileFactory } from "../species/SpeciesProfileFactory";
import { DatabasePool } from "../infrastructure/DatabasePool";
import { BkashGateway } from "../payments/BkashGateway";
import { PaymentService } from "../payments/PaymentService";
import { FeedingPlanner } from "../feeding/FeedingPlanner";
import { PlanNightAerationUseCase } from "../app/PlanNightAerationUseCase";
import { RecordReadingUseCase } from "../app/RecordReadingUseCase";
import { createApp } from "../http/HttpServer";
import { HealthController } from "../http/controllers/HealthController";
import { PondController } from "../http/controllers/PondController";
import { ReadingController } from "../http/controllers/ReadingController";
import { PlanController } from "../http/controllers/PlanController";
import { seedDemoFarm } from "./seed";

export const VERSION = "0.3.0-week3";

// COMPOSITION ROOT (Week 2). The one place that knows concrete classes. Layers only see abstractions.
export interface Container {
  app: Express; logger: Logger; config: AppConfig; clock: Clock;
  pool: DatabasePool; ponds: PondRepository; waterQuality: WaterQualityService; planNight: PlanNightAerationUseCase;
  recordReading: RecordReadingUseCase; payments: PaymentService; push: PushChannel; sms: SmsChannel;
}
export function buildContainer(env: NodeJS.ProcessEnv = process.env, clock: Clock = new SystemClock()): Container {
  const config = loadConfig(env);
  const logger: Logger = env.NEEROVA_LOG === "off" ? new NullLogger() : new ConsoleLogger();
  const ids = new SequentialIdGenerator();

  // W3 Singleton: the one process-wide pool (repositories will borrow from it once PostgreSQL lands).
  const pool = DatabasePool.getInstance({ maxConnections: 20 });
  const ponds = new InMemoryPondRepository();
  seedDemoFarm(ponds);
  const readings = new InMemoryReadingRepository();
  const planRepo = new InMemoryPlanRepository();

  // W3 Abstract Factory: every threshold is looked up through the pond's species profile family.
  const oxygenFor = (pondId: string) => speciesProfileFactory(ponds.findById(pondId)?.species ?? "tilapia").createOxygenThresholds();
  const waterQuality = new WaterQualityService(readings, new ReadingValidator(), oxygenFor, logger);
  const push = new PushChannel(), sms = new SmsChannel();
  // W3 Factory Method: channels are created by kind; push/sms instances are injected so demos can inspect them.
  const alerts = new AlertDispatcher(new DefaultAlertChannelFactory({ push, sms }), logger);
  const forecaster = new DoForecaster();
  const safety = new SafetyChecker([
    new AeratorCapacityRule(),
    new SensorHealthRule(config.maxReadingAgeMin),
    new MinForecastDoRule(forecaster, (pond) => oxygenFor(pond.id).minSafeDoMgL, config.forecastUncertainty),
  ]);
  const tariff = new TimeOfUseTariff(config.tariffPerKwh, config.peakTariffPerKwh, config.peakStartHour, config.peakEndHour, config.currency);
  const planNight = new PlanNightAerationUseCase(ponds, waterQuality, new CostMinimisingPlanner(), safety,
    new AerationPlanService(planRepo, clock, ids, logger), tariff, alerts, clock, logger,
    { startHour: config.nightStartHour, hours: config.nightHours });
  const recordReading = new RecordReadingUseCase(ponds, waterQuality, alerts);
  const payments = new PaymentService(new BkashGateway(), logger);
  const feeding = new FeedingPlanner(ponds, readings);

  const app = createApp({ logger, controllers: {
    health: new HealthController(VERSION),
    pond: new PondController(ponds, feeding),
    reading: new ReadingController(recordReading, waterQuality, clock),
    plan: new PlanController(planNight, planRepo),
  } });
  return { app, logger, config, clock, pool, ponds, waterQuality, planNight, recordReading, payments, push, sms };
}
