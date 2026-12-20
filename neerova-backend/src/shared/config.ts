// OPERABILITY: every tunable lives here and is read from the environment, not hard-coded in services.
export interface AppConfig {
  currency: string;
  tariffPerKwh: number;          // flat grid tariff (BDT/kWh)
  peakTariffPerKwh: number;      // time-of-use peak tariff (BDT/kWh)
  peakStartHour: number; peakEndHour: number;
  minSafeDoMgL: number;          // safety layer: forecast DO must stay at or above this
  criticalDoMgL: number;         // a live reading below this raises a CRITICAL alert
  forecastUncertainty: number;   // pessimistic multiplier on oxygen demand (1.2 = +20%)
  nightStartHour: number; nightHours: number;
  maxReadingAgeMin: number;      // sensor-health rule: older readings are not trusted
  subscriptionFee: number;       // monthly Neerova subscription (BDT)
  controlStrategy: string;       // W5 Strategy: timer | threshold | cost-minimising
  plannerFailureThreshold: number; plannerCooldownMs: number;  // W6 circuit breaker (cloud planner)
  paymentFailureThreshold: number; paymentCooldownMs: number;  // W6 circuit breaker (bKash)
  plannerTimeoutMs: number; plannerMaxConcurrent: number;      // W8 timeout + bulkhead (cloud planner)
  paymentTimeoutMs: number; paymentMaxConcurrent: number;      // W8 timeout + bulkhead (bKash)
  readingShards: string[];                                     // W8 consistent-hash shards for readings
  weatherTtlMs: number;                                        // W9 cache-aside TTL for weather
  securityEnabled: boolean; jwtSecret: string;                 // W9 Zero Trust (opt-in: NEEROVA_SECURITY=on)
  edgeApiKeys: string[]; rateLimitPerMin: number;              // "<key>:<farmId>" entries
  edgeDeadbandMgL: number; edgeHeartbeatMs: number;            // W10 edge filtering
  primaryPlanner: string; agentMaxSteps: number;               // W11: "llm-agent" | "strategy"
  autonomyMode: string;                                        // W11: SHADOW | SUPERVISED | AUTONOMOUS
  canaryPercent: number;                                       // W13: share of ponds on the candidate planner
  databaseUrl?: string; dbPoolMax: number;                     // W15: PostgreSQL (unset = in-memory storage)
  redisUrl?: string; latestReadingTtlMs: number;               // W15: Redis for latest readings + shared weather cache
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    currency: env.NEEROVA_CURRENCY ?? "BDT",
    tariffPerKwh: num(env.NEEROVA_TARIFF_PER_KWH, 8.5),
    peakTariffPerKwh: num(env.NEEROVA_PEAK_TARIFF_PER_KWH, 11.5),
    peakStartHour: num(env.NEEROVA_PEAK_START_HOUR, 17),
    peakEndHour: num(env.NEEROVA_PEAK_END_HOUR, 23),
    minSafeDoMgL: num(env.NEEROVA_MIN_SAFE_DO, 3.0),
    criticalDoMgL: num(env.NEEROVA_CRITICAL_DO, 2.0),
    forecastUncertainty: num(env.NEEROVA_FORECAST_UNCERTAINTY, 1.2),
    nightStartHour: num(env.NEEROVA_NIGHT_START_HOUR, 18),
    nightHours: num(env.NEEROVA_NIGHT_HOURS, 12),
    maxReadingAgeMin: num(env.NEEROVA_MAX_READING_AGE_MIN, 30),
    subscriptionFee: num(env.NEEROVA_SUBSCRIPTION_FEE, 499),
    controlStrategy: env.NEEROVA_CONTROL_STRATEGY ?? "cost-minimising",
    plannerFailureThreshold: num(env.NEEROVA_PLANNER_CB_THRESHOLD, 3),
    plannerCooldownMs: num(env.NEEROVA_PLANNER_CB_COOLDOWN_MS, 30000),
    paymentFailureThreshold: num(env.NEEROVA_PAY_CB_THRESHOLD, 3),
    paymentCooldownMs: num(env.NEEROVA_PAY_CB_COOLDOWN_MS, 10000),
    plannerTimeoutMs: num(env.NEEROVA_PLANNER_TIMEOUT_MS, 3000),
    plannerMaxConcurrent: num(env.NEEROVA_PLANNER_MAX_CONCURRENT, 10),
    paymentTimeoutMs: num(env.NEEROVA_PAY_TIMEOUT_MS, 2000),
    paymentMaxConcurrent: num(env.NEEROVA_PAY_MAX_CONCURRENT, 8),
    weatherTtlMs: num(env.NEEROVA_WEATHER_TTL_MS, 30 * 60_000),
    securityEnabled: (env.NEEROVA_SECURITY ?? "off") === "on",
    jwtSecret: env.NEEROVA_JWT_SECRET ?? "dev-only-secret-change-me-please",
    edgeApiKeys: (env.NEEROVA_EDGE_API_KEYS ?? "").split(",").map((k) => k.trim()).filter(Boolean),
    rateLimitPerMin: num(env.NEEROVA_RATE_LIMIT_PER_MIN, 120),
    edgeDeadbandMgL: num(env.NEEROVA_EDGE_DEADBAND_MG_L, 0.2),
    edgeHeartbeatMs: num(env.NEEROVA_EDGE_HEARTBEAT_MS, 10 * 60_000),
    primaryPlanner: env.NEEROVA_PRIMARY_PLANNER ?? "llm-agent",
    agentMaxSteps: num(env.NEEROVA_AGENT_MAX_STEPS, 8),
    autonomyMode: env.NEEROVA_AUTONOMY ?? "AUTONOMOUS",
    canaryPercent: num(env.NEEROVA_CANARY_PERCENT, 0),
    databaseUrl: env.DATABASE_URL || undefined,
    dbPoolMax: num(env.NEEROVA_DB_POOL_MAX, 10),
    redisUrl: env.REDIS_URL || undefined,
    latestReadingTtlMs: num(env.NEEROVA_LATEST_READING_TTL_MS, 6 * 60 * 60_000),
    readingShards: (env.NEEROVA_READING_SHARDS ?? "readings-a,readings-b,readings-c").split(",").map((s) => s.trim()).filter(Boolean),
  };
}
function num(value: string | undefined, fallback: number): number {
  const n = Number(value); return value !== undefined && Number.isFinite(n) ? n : fallback;
}
