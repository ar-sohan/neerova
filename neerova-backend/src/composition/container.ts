import { Express } from "express";
import { AppConfig, loadConfig, DEV_JWT_SECRET } from "../shared/config";
import { Clock, IdGenerator, Logger } from "../shared/types";
import { ConsoleLogger, NullLogger } from "../shared/ConsoleLogger";
import { SystemClock } from "../shared/SystemClock";
import { SequentialIdGenerator } from "../shared/SequentialIdGenerator";
import { UniqueIdGenerator } from "../shared/UniqueIdGenerator";
import { InMemoryPondRepository } from "../ponds/InMemoryPondRepository";
import { PondRepository } from "../ponds/PondRepository";
import { InMemoryReadingRepository } from "../monitoring/InMemoryReadingRepository";
import { ReadingValidator } from "../monitoring/ReadingValidator";
import { WaterQualityService } from "../monitoring/WaterQualityService";
import { DoForecaster } from "../planning/DoForecaster";
import { StrategyPlanningAgent, controlStrategy } from "../planning/ControlStrategy";
import { PlanEventPublisher } from "../planning/PlanEvents";
import { FarmerAlertObserver } from "../planning/observers/FarmerAlertObserver";
import { PlanAnalyticsObserver } from "../planning/observers/PlanAnalyticsObserver";
import { AeratorController } from "../actuation/AeratorController";
import { CommandInvoker } from "../actuation/Command";
import { ManualOverrideUseCase } from "../app/ManualOverrideUseCase";
import { ActuationController } from "../http/controllers/ActuationController";
import { EventBroker } from "../messaging/EventBroker";
import { CircuitBreaker } from "../resilience/CircuitBreaker";
import { RemotePlannerClient } from "../planning/RemotePlannerClient";
import { ResilientPlanningAgent } from "../planning/ResilientPlanningAgent";
import { CostMinimisingStrategy } from "../planning/ControlStrategy";
import { ResilientPaymentGateway } from "../payments/ResilientPaymentGateway";
import { SimulatedEdgeGateway } from "../edge/EdgeGateway";
import { ActivatePlanUseCase } from "../app/ActivatePlanUseCase";
import { Bulkhead } from "../resilience/Bulkhead";
import { ShardedReadingRepository } from "../scaling/ShardedReadingRepository";
import { ReadingRepository } from "../monitoring/ReadingRepository";
import { RequestHandler } from "express";
import { TtlCache } from "../performance/TtlCache";
import { SimulatedWeatherApi } from "../weather/SimulatedWeatherApi";
import { CachingWeatherProvider } from "../weather/CachingWeatherProvider";
import { NightWeather } from "../weather/WeatherPort";
import { MetricsRegistry } from "../observability/MetricsRegistry";
import { Tracer } from "../observability/Tracer";
import { MetricsObserver } from "../observability/MetricsObserver";
import { JwtService } from "../security/JwtService";
import { ApiKeyGuard } from "../security/ApiKeyGuard";
import { RateLimiter } from "../security/RateLimiter";
import { InMemoryAccountRepository, AccountRepository } from "../accounts/AccountRepository";
import { OtpService } from "../accounts/OtpService";
import { authenticate, rateLimit, edgeScope, farmGuard, pondGuard, planGuard, requireRole } from "../http/middleware/security";
import { tracing } from "../http/middleware/tracing";
import { AuthController } from "../http/controllers/AuthController";
import { MetricsController } from "../http/controllers/MetricsController";
import { seedAccounts } from "./seed";
import { TopicBroker } from "../iot/TopicBroker";
import { EdgeProcessor } from "../iot/EdgeProcessor";
import { PondNode } from "../iot/PondNode";
import { TelemetryIngest } from "../iot/TelemetryIngest";
import { DecisionLedger } from "../ledger/DecisionLedger";
import { HashChain } from "../ledger/HashChain";
import { Topics } from "../messaging/DomainEvents";
import { PlanDecidedEvent, PlanActivatedEvent } from "../planning/PlanEvents";
import { LedgerController } from "../http/controllers/LedgerController";
import { HeuristicLlm } from "../ai/LlmClient";
import { ReActPlanningAgent } from "../ai/ReActPlanningAgent";
import { planningTools } from "../ai/planningTools";
import { EpisodicMemory } from "../ai/Memory";
import { PlanOutputGuard, GuardedAgent, InputGuard, OutputGuard } from "../ai/Guardrails";
import { Retriever, RagPipeline } from "../ai/Rag";
import { AdvisorAgent } from "../ai/AdvisorAgent";
import { Supervisor } from "../ai/Supervisor";
import { Agent } from "../ai/Agent";
import { aquacultureKb } from "../ai/knowledgeBase";
import { AutonomyMode, parseAutonomy } from "../ai/AutonomyMode";
import { AdvisorController } from "../http/controllers/AdvisorController";
import { CanaryRouter } from "../deploy/CanaryRouter";
import { CanaryPlanningAgent } from "../deploy/CanaryPlanningAgent";
import { DeployController } from "../http/controllers/DeployController";
import { ThresholdStrategy } from "../planning/ControlStrategy";
import { nightlyPlanningHandler, NightlyPlanningEvent, NightlyPlanningResult, Handler } from "../serverless/handlers";
import { SafetyChecker } from "../planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule, SensorHealthRule } from "../planning/rules";
import { InMemoryPlanRepository } from "../planning/InMemoryPlanRepository";
import { PlanRepository } from "../planning/PlanRepository";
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
import { seedDemoFarm, seedProbes, probeForPond } from "./seed";
import { CachingReadingProxy } from "../monitoring/CachingReadingProxy";
import { LegacyProbeSdk } from "../sensors/LegacyProbeSdk";
import { LegacyProbeAdapter } from "../sensors/LegacyProbeAdapter";
import { SensorPort } from "../sensors/SensorPort";
import { LoggingChannel, RetryingChannel, BanglaPrefixChannel } from "../alerts/ChannelDecorators";
import { NightAerationFacade } from "../app/NightAerationFacade";
import { InfrastructureAdapters, connectInfrastructure } from "./infrastructure";
import { OutboxEventBroker } from "../messaging/Outbox";
import { IdempotentPaymentGateway, InMemoryPaymentStore } from "../payments/IdempotentPaymentGateway";
import { SharedWeatherCache } from "../weather/SharedWeatherCache";
import { WeatherPort } from "../weather/WeatherPort";
import { LlmClient } from "../ai/LlmClient";
import { OpenAiCompatibleLlm, BudgetedLlm } from "../ai/OpenAiCompatibleLlm";
import { Embedder, HashingEmbedder, OpenAiCompatibleEmbedder } from "../ai/Embeddings";
import { InMemoryVectorIndex, SemanticRetriever } from "../ai/VectorIndex";
import { DocRetriever } from "../ai/Rag";
import { GoogleIdTokenVerifier, HttpJwksSource } from "../identity/GoogleIdTokenVerifier";
import { GoogleSignInService } from "../accounts/GoogleSignInService";
import { OpenWeatherMapApi, parseFarmLocations } from "../integrations/OpenWeatherMapApi";
import { TwilioSmsChannel } from "../integrations/TwilioSmsChannel";
import { AlertChannel } from "../alerts/AlertChannel";

export const VERSION = "0.16.1";

// COMPOSITION ROOT (Week 2). The one place that knows concrete classes. Layers only see abstractions.
export interface Container {
  app: Express; logger: Logger; config: AppConfig; clock: Clock;
  pool: DatabasePool; ponds: PondRepository; waterQuality: WaterQualityService; planNight: PlanNightAerationUseCase;
  recordReading: RecordReadingUseCase; facade: NightAerationFacade; sensors: SensorPort; probeSdk: LegacyProbeSdk; readingCache: CachingReadingProxy; shardedReadings: ShardedReadingRepository; canary: CanaryRouter; nightlyPlanning: Handler<NightlyPlanningEvent, NightlyPlanningResult>; weatherApi: SimulatedWeatherApi; llmAgent: ReActPlanningAgent; episodes: EpisodicMemory; advisor: Agent; autonomy: { mode: AutonomyMode }; mqtt: TopicBroker; edgeProcessor: EdgeProcessor; pondNodes: Map<string, PondNode>; ingest: TelemetryIngest; ledger: DecisionLedger; metrics: MetricsRegistry; tracer: Tracer; jwt: JwtService; otp: OtpService; accounts: AccountRepository; agent: StrategyPlanningAgent; cloudPlanner: RemotePlannerClient; plannerBreaker: CircuitBreaker; resilientPlanner: ResilientPlanningAgent; broker: EventBroker; edge: SimulatedEdgeGateway; activatePlan: ActivatePlanUseCase; analytics: PlanAnalyticsObserver; override: ManualOverrideUseCase; payments: PaymentService; push: PushChannel; sms: SmsChannel;
  storage: string; infra: InfrastructureAdapters; plans: PlanRepository; close(): Promise<void>;
}
export interface ContainerOptions {
  otpGenerator?: () => string;
  /** Week 15: durable adapters from connectInfrastructure(); omitted = everything in memory (tests, demos). */
  infra?: InfrastructureAdapters;
  logger?: Logger;
}
export function buildContainer(env: NodeJS.ProcessEnv = process.env, clock: Clock = new SystemClock(), opts: ContainerOptions = {}): Container {
  const config = loadConfig(env);
  const logger: Logger = opts.logger ?? (env.NEEROVA_LOG === "off" ? new NullLogger() : new ConsoleLogger());
  const infra: InfrastructureAdapters = opts.infra ?? { storage: "memory", close: async () => undefined };
  // W15: durable storage needs ids that never repeat after a restart (see UniqueIdGenerator).
  const ids: IdGenerator = infra.planRepo ? new UniqueIdGenerator() : new SequentialIdGenerator();

  // W3 Singleton: the one process-wide pool (repositories will borrow from it once PostgreSQL lands).
  const pool = DatabasePool.getInstance({ maxConnections: 20 });
  const metrics = new MetricsRegistry(); // W9 observability
  const tracer = new Tracer(clock);
  const ponds = new InMemoryPondRepository();
  seedDemoFarm(ponds);
  // W4 Proxy: latest readings are served from a cache in front of the real store (Redis role).
  // W8 Sharding: behind the cache, readings are partitioned by pondId on a consistent-hash ring.
  const shardedReadings = new ShardedReadingRepository(new Map<string, ReadingRepository>(config.readingShards.map((n) => [n, new InMemoryReadingRepository()])));
  // W15: in PostgreSQL/Redis mode the sharded store is wrapped so appends are also stored durably and shared.
  const readings = new CachingReadingProxy(infra.wrapReadings ? infra.wrapReadings(shardedReadings) : shardedReadings, logger);
  // W4 Adapter: the legacy vendor probe is exposed through our SensorPort.
  const probeSdk = new LegacyProbeSdk(); seedProbes(probeSdk);
  const sensors: SensorPort = new LegacyProbeAdapter(probeSdk, probeForPond, clock);
  const planRepo = infra.planRepo ?? new InMemoryPlanRepository();   // W15: PostgresPlanRepository when DATABASE_URL is set

  // W3 Abstract Factory: every threshold is looked up through the pond's species profile family.
  const oxygenFor = (pondId: string) => speciesProfileFactory(ponds.findById(pondId)?.species ?? "tilapia").createOxygenThresholds();
  const waterQuality = new WaterQualityService(readings, new ReadingValidator(clock, config.maxClockSkewMin), oxygenFor, logger);
  const push = new PushChannel(), sms = new SmsChannel();
  // W16: real SMS through Twilio when TWILIO_* is set; otherwise the stand-in with an inspectable outbox.
  const smsTransport: AlertChannel = config.twilio ? new TwilioSmsChannel(config.twilio) : sms;
  // W3 Factory Method: channels are created by kind; push/sms instances are injected so demos can inspect them.
  const alerts = new AlertDispatcher(new DefaultAlertChannelFactory({
    // W4 Decorators stack: logging(retrying(channel)); SMS also gets a Bangla heading.
    push: new LoggingChannel(new RetryingChannel(push), logger),
    sms: new LoggingChannel(new RetryingChannel(new BanglaPrefixChannel(smsTransport)), logger),
  }), logger);
  const forecaster = new DoForecaster();
  const safety = new SafetyChecker([
    new AeratorCapacityRule(),
    new SensorHealthRule(config.maxReadingAgeMin),
    new MinForecastDoRule(forecaster, (pond) => oxygenFor(pond.id).minSafeDoMgL, config.forecastUncertainty),
  ]);
  const tariff = new TimeOfUseTariff(config.tariffPerKwh, config.peakTariffPerKwh, config.peakStartHour, config.peakEndHour, config.currency);
  // W5 Strategy: the control algorithm is chosen from config and can be swapped at runtime.
  const agent = new StrategyPlanningAgent(controlStrategy(config.controlStrategy, forecaster));
  logger.info("control.strategy", { strategy: agent.name });
  // W6 Design for failure: the cloud planner is primary; on errors the breaker opens and the local
  // strategy agent (what the edge box runs) takes over. Either proposal still goes through the safety layer.
  // W11 Agentic AI: the cloud hosts a ReAct agent (LLM + read-only tools + step budget + output guard),
  // with episodic memory of past nights. It only PROPOSES; the safety layer still verifies.
  const episodes = new EpisodicMemory();
  // W16: a real model (any OpenAI-compatible endpoint) when NEEROVA_LLM_PROVIDER=openai-compatible, always
  // behind a daily call budget. The agent, tools, guard, fallback and safety layer are unchanged.
  const llm: LlmClient = config.llmProvider === "openai-compatible"
    ? new BudgetedLlm(new OpenAiCompatibleLlm({ baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.llmModel, timeoutMs: config.llmTimeoutMs }), config.llmMaxCallsPerDay, clock)
    : new HeuristicLlm();
  logger.info("llm.provider", { provider: config.llmProvider, model: llm.model });
  const llmAgent = new ReActPlanningAgent(llm, (ctx) => planningTools(ctx, { forecaster, tariff, episodes,
    minSafeDo: oxygenFor(ctx.pond.id).minSafeDoMgL, uncertainty: config.forecastUncertainty }), new PlanOutputGuard(), config.agentMaxSteps, logger);
  // W13 Canary: a candidate planner gets NEEROVA_CANARY_PERCENT of ponds (sticky); auto-rollback on safety metrics.
  const canary = new CanaryRouter({ percent: config.canaryPercent, minSamples: 10, maxExtraInterventionRate: 0.1 });
  const candidate = new StrategyPlanningAgent(new ThresholdStrategy(forecaster));
  const stablePlanner = config.primaryPlanner === "strategy" ? new StrategyPlanningAgent(new CostMinimisingStrategy()) : llmAgent;
  const cloudPlanner = new RemotePlannerClient(new CanaryPlanningAgent(stablePlanner, candidate, canary));
  const plannerBreaker = new CircuitBreaker({ failureThreshold: config.plannerFailureThreshold, cooldownMs: config.plannerCooldownMs }, clock);
  plannerBreaker.onStateChange((from, to) => { metrics.increment(`breaker.cloud-planner.${to.toLowerCase()}`); logger.warn("breaker.state", { breaker: "cloud-planner", from, to }); });
  // W8: + timeout and a bulkhead so a slow LLM cannot exhaust the workers at dusk.
  const resilientPlanner = new ResilientPlanningAgent(cloudPlanner, agent, plannerBreaker, logger,
    { timeoutMs: config.plannerTimeoutMs, bulkhead: new Bulkhead(config.plannerMaxConcurrent, "cloud-planner") });
  // W5 Observer: plan decisions are published; observers alert the farmer and record analytics.
  // W6 Event-driven: plan events travel through a shared broker (Observer -> pub/sub).
  // W15: with a database the broker writes every event to the transactional outbox before delivering it.
  const broker = infra.outbox ? new OutboxEventBroker(infra.outbox, logger) : new EventBroker(logger);
  const events = new PlanEventPublisher(broker);
  events.subscribe(new FarmerAlertObserver(alerts));
  const analytics = new PlanAnalyticsObserver();
  events.subscribe(analytics);
  events.subscribe(new MetricsObserver(metrics)); // W9: plan verdicts as metrics
  broker.subscribe<PlanDecidedEvent>(Topics.PlanApproved, (e) => { episodes.record({ pondId: e.pondId, at: clock.now().toISOString(), verdict: e.verdict, aeratorHours: e.aeratorHours }); });
  for (const t of [Topics.PlanApproved, Topics.PlanRejected]) broker.subscribe<PlanDecidedEvent>(t, (e) => { canary.observe(canary.trackFor(e.pondId), e.verdict); });
  broker.subscribe<PlanDecidedEvent>(Topics.PlanRejected, (e) => { episodes.record({ pondId: e.pondId, at: clock.now().toISOString(), verdict: e.verdict, aeratorHours: 0 }); });
  // W10 Tamper-evident decision log: every plan verdict and activation is hash-chained.
  const ledger = new DecisionLedger(infra.ledgerChain ?? new HashChain(clock));   // W15: chain loaded from PostgreSQL
  for (const t of [Topics.PlanApproved, Topics.PlanRejected])
    broker.subscribe<PlanDecidedEvent>(t, (e) => { ledger.record({ kind: e.type, pondId: e.pondId, ref: e.planId, detail: `${e.verdict} ${e.cost} ${e.findings.join("; ")}`.trim() }); });
  broker.subscribe<PlanActivatedEvent>(Topics.PlanActivated, (e) => { ledger.record({ kind: e.type, pondId: e.pondId, ref: e.planId, detail: "schedule on edge box" }); });
  // W9 Cache-Aside: one weather API call per farm per TTL window, however many ponds plan at dusk.
  const weatherApi = new SimulatedWeatherApi();
  // W15: a second, shared cache level in Redis, so a cluster still makes one call per farm per TTL window.
  // W16: the real OpenWeatherMap API when OPENWEATHERMAP_API_KEY is set (farm coordinates from NEEROVA_FARM_LOCATIONS).
  const farmLocations = parseFarmLocations(config.farmLocations);
  const weatherOrigin: WeatherPort = config.openWeatherMapApiKey ? new OpenWeatherMapApi(config.openWeatherMapApiKey, (id) => farmLocations.get(id)) : weatherApi;
  const weatherSource: WeatherPort = infra.kv ? new SharedWeatherCache(weatherOrigin, infra.kv, config.weatherTtlMs, logger) : weatherOrigin;
  const weather = new CachingWeatherProvider(weatherSource, new TtlCache<NightWeather>(config.weatherTtlMs, clock), metrics);
  const planNight = new PlanNightAerationUseCase(ponds, waterQuality, resilientPlanner, safety,
    new AerationPlanService(planRepo, clock, ids, logger), tariff, events, clock, logger,
    { startHour: config.nightStartHour, hours: config.nightHours }, weather);
  const recordReading = new RecordReadingUseCase(ponds, waterQuality, alerts);
  const facade = new NightAerationFacade(sensors, recordReading, planNight, planRepo, ponds, tariff); // W4 Facade
  // W5 Command: manual aerator overrides are undoable, audited commands.
  // Bugfix: cutting aeration while the latest oxygen reading is below the species' safe minimum is flagged.
  const overrideRisk = (pondId: string, from: number, to: number): string | undefined => {
    const r = readings.latest(pondId), min = oxygenFor(pondId).minSafeDoMgL;
    return r && to < from && r.dissolvedOxygenMgL < min
      ? `oxygen is ${r.dissolvedOxygenMgL} mg/L, below the safe ${min} mg/L for this pond; fewer aerators may kill fish` : undefined;
  };
  const override = new ManualOverrideUseCase(ponds, new AeratorController((id) => ponds.findById(id)?.aerators.length ?? 0), new CommandInvoker(clock), ledger, overrideRisk);
  // W15: the idempotency record lives in a durable store, so a restart can never cause a double charge.
  const payments = new PaymentService(new IdempotentPaymentGateway(new ResilientPaymentGateway(new BkashGateway(),
    new CircuitBreaker({ failureThreshold: config.paymentFailureThreshold, cooldownMs: config.paymentCooldownMs }, clock),
    3, config.paymentTimeoutMs, new Bulkhead(config.paymentMaxConcurrent, "bkash")), infra.paymentStore ?? new InMemoryPaymentStore()), logger);
  // W6 Saga: activating a plan spans the plan store, the edge box and the farmer notification.
  const edge = new SimulatedEdgeGateway();
  const autonomy = { mode: parseAutonomy(config.autonomyMode) }; // W11 human-in-the-loop
  const activatePlan = new ActivatePlanUseCase(planRepo, ponds, edge, events, logger, () => autonomy.mode);
  const feeding = new FeedingPlanner(ponds, readings);

  // W11 Farmer advisor: Supervisor (orchestrator) -> RAG specialists, wrapped in input/output guardrails.
  // W16: semantic retrieval (embeddings in one shared vector index: memory, or pgvector) unless set to "keyword".
  const embedder: Embedder = config.embeddingProvider === "openai-compatible"
    ? new OpenAiCompatibleEmbedder({ baseUrl: config.llmBaseUrl, apiKey: config.llmApiKey, model: config.embeddingModel, dimensions: config.embeddingDimensions })
    : new HashingEmbedder(config.embeddingDimensions);
  const vectorIndex = infra.vectorIndex ?? new InMemoryVectorIndex();
  const retrieverFor = (docs: typeof aquacultureKb): DocRetriever =>
    config.advisorRetrieval === "keyword" ? new Retriever(docs) : new SemanticRetriever(docs, embedder, vectorIndex);
  const byTopic = (t: string) => new RagPipeline(retrieverFor(aquacultureKb.filter((d) => d.topic.includes(t))));
  const advisor: Agent = new GuardedAgent(new Supervisor([
    { agent: new AdvisorAgent("water-quality-advisor", byTopic("water")), keywords: ["oxygen", "do ", "ph", "ammonia", "gasping", "cloudy", "lime"] },
    { agent: new AdvisorAgent("feeding-advisor", byTopic("feeding")), keywords: ["feed", "ration", "eat"] },
    { agent: new AdvisorAgent("account-advisor", byTopic("billing")), keywords: ["bkash", "pay", "subscription", "bill"] },
  ], new AdvisorAgent("general-advisor", new RagPipeline(retrieverFor(aquacultureKb)))), new InputGuard(), new OutputGuard());
  // W10 IoT: pond nodes -> MQTT topics -> edge processor (filter, local reaction, offline buffer) -> cloud ingest.
  const mqtt = new TopicBroker();
  const ingest = new TelemetryIngest(recordReading, logger);
  const edgeProcessor = new EdgeProcessor(mqtt, (r) => ingest.handle(r), { deadbandMgL: config.edgeDeadbandMgL, heartbeatMs: config.edgeHeartbeatMs,
    criticalDoMgL: config.criticalDoMgL, aeratorsFor: (id) => ponds.findById(id)?.aerators.length ?? 0 });
  const pondNodes = new Map<string, PondNode>();
  for (const id of ["pond_01", "pond_02"]) { const p = ponds.findById(id)!; pondNodes.set(id, new PondNode(mqtt, p.farmId, p.id, p.aerators.length)); }
  // W9 Zero Trust: OTP login -> 15-minute JWT for people; per-farm API keys for edge boxes.
  const accounts = new InMemoryAccountRepository(); seedAccounts(accounts);
  const jwt = new JwtService(config.jwtSecret, clock);
  // Bugfix: security mode with the published placeholder secret would let anyone forge a login, so the
  // app now refuses to start instead of only logging a warning.
  if (config.securityEnabled && (config.jwtSecret === DEV_JWT_SECRET || /change-me/i.test(config.jwtSecret)))
    throw new Error("NEEROVA_SECURITY=on needs a real NEEROVA_JWT_SECRET (a long random string, not the example value)");
  if (!config.securityEnabled) logger.warn("security.disabled", { hint: "every route is open; set NEEROVA_SECURITY=on before going public" });
  const otp = new OtpService(accounts, new DefaultAlertChannelFactory({ sms: smsTransport }).create("sms"), jwt, clock, opts.otpGenerator);
  // W16: officers may sign in with Google once NEEROVA_GOOGLE_CLIENT_ID is set; their work emails are pre-registered.
  config.officerGoogleEmails.forEach((email, i) => {
    if (!accounts.findByEmail(email)) accounts.save({ userId: `officer_g${i + 1}`, phone: "", name: email, role: "officer", email });
  });
  const googleSignIn = config.googleClientId
    ? new GoogleSignInService(new GoogleIdTokenVerifier(new HttpJwksSource(undefined, clock), config.googleClientId, clock, { allowedHostedDomain: config.googleHostedDomain }), accounts, jwt)
    : undefined;
  const preRouteMiddleware: RequestHandler[] = config.securityEnabled
    ? [authenticate(jwt, new ApiKeyGuard(config.edgeApiKeys), config.metricsToken), rateLimit(new RateLimiter(config.rateLimitPerMin, config.rateLimitPerMin / 60, clock)), edgeScope()]
    : [];
  const guards = config.securityEnabled ? { farmId: farmGuard(), pondId: pondGuard(ponds), planId: planGuard(planRepo, ponds),
    officerOnly: requireRole("officer"), metricsReaders: requireRole("officer", "metrics") } : {};
  logger.info("security.mode", { enabled: config.securityEnabled });
  const app = createApp({ logger, firstMiddleware: [tracing(tracer, metrics)], preRouteMiddleware, guards, controllers: {
    auth: new AuthController(otp, googleSignIn),
    ledger: new LedgerController(ledger),
    advisor: new AdvisorController(advisor, llmAgent),
    deploy: new DeployController(canary),
    metrics: new MetricsController(metrics, () => ({ readingCache: readings.stats(), plannerBreaker: plannerBreaker.current, storage: infra.storage, writeQueues: infra.queueStats?.() ?? {}, planAnalytics: analytics.stats() })),
    health: new HealthController(VERSION, () => ({ storage: infra.storage })),
    pond: new PondController(ponds, feeding),
    reading: new ReadingController(recordReading, waterQuality, clock),
    plan: new PlanController(facade, planRepo, activatePlan),
    actuation: new ActuationController(override),
  } });
  // W13 Serverless: the same Facade, exposed as a stateless scheduled handler (one invocation per farm).
  const nightlyPlanning = nightlyPlanningHandler(ponds, facade);
  return { storage: infra.storage, infra, plans: planRepo, close: () => infra.close(), canary, nightlyPlanning, llmAgent, episodes, advisor, autonomy, weatherApi, mqtt, edgeProcessor, pondNodes, ingest, ledger, metrics, tracer, jwt, otp, accounts, app, logger, config, clock, pool, ponds, waterQuality, planNight, recordReading, facade, sensors, probeSdk, readingCache: readings, shardedReadings, agent, cloudPlanner, plannerBreaker, resilientPlanner, broker, edge, activatePlan, analytics, override, payments, push, sms };
}

/**
 * Week 15: the production entry point. Connects PostgreSQL/Redis when DATABASE_URL/REDIS_URL are set,
 * builds the same object graph as buildContainer(), reloads stored readings and re-delivers any outbox
 * events a previous crash left behind.
 */
export async function buildContainerAsync(env: NodeJS.ProcessEnv = process.env, clock: Clock = new SystemClock(), opts: ContainerOptions = {}): Promise<Container> {
  const logger: Logger = opts.logger ?? (env.NEEROVA_LOG === "off" ? new NullLogger() : new ConsoleLogger());
  const infra = await connectInfrastructure(loadConfig(env), clock, logger);
  const c = buildContainer(env, clock, { ...opts, infra, logger });
  if (infra.hydrateReadings) logger.info("readings.hydrated", { count: await infra.hydrateReadings(c.shardedReadings) });
  if (c.broker instanceof OutboxEventBroker) await c.broker.replayPending();
  return c;
}
