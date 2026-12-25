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
  securityEnabled: boolean; jwtSecret: string; metricsToken?: string; maxClockSkewMin: number; // W9 Zero Trust (opt-in: NEEROVA_SECURITY=on)
  edgeApiKeys: string[]; rateLimitPerMin: number;              // "<key>:<farmId>" entries
  edgeDeadbandMgL: number; edgeHeartbeatMs: number;            // W10 edge filtering
  primaryPlanner: string; agentMaxSteps: number;               // W11: "llm-agent" | "strategy"
  autonomyMode: string;                                        // W11: SHADOW | SUPERVISED | AUTONOMOUS
  canaryPercent: number;                                       // W13: share of ponds on the candidate planner
  databaseUrl?: string; dbPoolMax: number;                     // W15: PostgreSQL (unset = in-memory storage)
  redisUrl?: string; latestReadingTtlMs: number;               // W15: Redis for latest readings + shared weather cache
  llmProvider: string; llmBaseUrl: string; llmApiKey: string;  // W16: "heuristic" | "openai-compatible"
  llmModel: string; llmMaxCallsPerDay: number; llmTimeoutMs: number;
  advisorRetrieval: string;                                    // W16: "semantic" | "keyword"
  embeddingProvider: string; embeddingModel: string; embeddingDimensions: number; pgvector: boolean;
  googleClientId?: string; googleHostedDomain?: string; officerGoogleEmails: string[];   // W16: officer sign-in
  openWeatherMapApiKey?: string; farmLocations?: string;        // W16: real weather
  twilio?: { accountSid: string; authToken: string; from?: string; messagingServiceSid?: string };  // W16: real SMS
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return {
    currency: str(env.NEEROVA_CURRENCY, "BDT"),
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
    controlStrategy: str(env.NEEROVA_CONTROL_STRATEGY, "cost-minimising"),
    plannerFailureThreshold: num(env.NEEROVA_PLANNER_CB_THRESHOLD, 3),
    plannerCooldownMs: num(env.NEEROVA_PLANNER_CB_COOLDOWN_MS, 30000),
    paymentFailureThreshold: num(env.NEEROVA_PAY_CB_THRESHOLD, 3),
    paymentCooldownMs: num(env.NEEROVA_PAY_CB_COOLDOWN_MS, 10000),
    // A real LLM needs several seconds per step, so its default timeout is longer (Week 16).
    plannerTimeoutMs: num(env.NEEROVA_PLANNER_TIMEOUT_MS, str(env.NEEROVA_LLM_PROVIDER, "heuristic") === "heuristic" ? 3000 : 90_000),
    plannerMaxConcurrent: num(env.NEEROVA_PLANNER_MAX_CONCURRENT, 10),
    paymentTimeoutMs: num(env.NEEROVA_PAY_TIMEOUT_MS, 2000),
    paymentMaxConcurrent: num(env.NEEROVA_PAY_MAX_CONCURRENT, 8),
    weatherTtlMs: num(env.NEEROVA_WEATHER_TTL_MS, 30 * 60_000),
    securityEnabled: str(env.NEEROVA_SECURITY, "off") === "on",
    jwtSecret: str(env.NEEROVA_JWT_SECRET, DEV_JWT_SECRET),
    edgeApiKeys: str(env.NEEROVA_EDGE_API_KEYS, "").split(",").map((k) => k.trim()).filter(Boolean),
    metricsToken: env.NEEROVA_METRICS_TOKEN?.trim() || undefined,
    maxClockSkewMin: num(env.NEEROVA_MAX_CLOCK_SKEW_MIN, 5),
    rateLimitPerMin: num(env.NEEROVA_RATE_LIMIT_PER_MIN, 120),
    edgeDeadbandMgL: num(env.NEEROVA_EDGE_DEADBAND_MG_L, 0.2),
    edgeHeartbeatMs: num(env.NEEROVA_EDGE_HEARTBEAT_MS, 10 * 60_000),
    primaryPlanner: str(env.NEEROVA_PRIMARY_PLANNER, "llm-agent"),
    agentMaxSteps: num(env.NEEROVA_AGENT_MAX_STEPS, 8),
    autonomyMode: str(env.NEEROVA_AUTONOMY, "SUPERVISED"),   // bugfix: the safe mode is the default
    canaryPercent: num(env.NEEROVA_CANARY_PERCENT, 0),
    databaseUrl: env.DATABASE_URL || undefined,
    dbPoolMax: num(env.NEEROVA_DB_POOL_MAX, 10),
    redisUrl: env.REDIS_URL || undefined,
    latestReadingTtlMs: num(env.NEEROVA_LATEST_READING_TTL_MS, 6 * 60 * 60_000),
    llmProvider: str(env.NEEROVA_LLM_PROVIDER, "heuristic"),
    llmBaseUrl: str(env.NEEROVA_LLM_BASE_URL, "https://api.openai.com/v1"),
    llmApiKey: str(env.NEEROVA_LLM_API_KEY, ""),
    llmModel: str(env.NEEROVA_LLM_MODEL, ""),
    llmMaxCallsPerDay: num(env.NEEROVA_LLM_MAX_CALLS_PER_DAY, 2000),
    llmTimeoutMs: num(env.NEEROVA_LLM_TIMEOUT_MS, 20_000),
    advisorRetrieval: str(env.NEEROVA_ADVISOR_RETRIEVAL, "semantic"),
    embeddingProvider: str(env.NEEROVA_EMBEDDING_PROVIDER, "hashing"),
    embeddingModel: str(env.NEEROVA_EMBEDDING_MODEL, ""),
    embeddingDimensions: num(env.NEEROVA_EMBEDDING_DIMENSIONS, 256),
    pgvector: str(env.NEEROVA_PGVECTOR, "off") === "on",
    googleClientId: env.NEEROVA_GOOGLE_CLIENT_ID || undefined,
    googleHostedDomain: env.NEEROVA_GOOGLE_HOSTED_DOMAIN || undefined,
    officerGoogleEmails: str(env.NEEROVA_OFFICER_GOOGLE_EMAILS, "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean),
    openWeatherMapApiKey: env.OPENWEATHERMAP_API_KEY || undefined,
    farmLocations: env.NEEROVA_FARM_LOCATIONS || undefined,
    twilio: env.TWILIO_ACCOUNT_SID ? { accountSid: env.TWILIO_ACCOUNT_SID, authToken: env.TWILIO_AUTH_TOKEN ?? "",
      from: env.TWILIO_FROM || undefined, messagingServiceSid: env.TWILIO_MESSAGING_SERVICE_SID || undefined } : undefined,
    readingShards: str(env.NEEROVA_READING_SHARDS, "readings-a,readings-b,readings-c").split(",").map((s) => s.trim()).filter(Boolean),
  };
}
/** The placeholder secret used when none is set. Security mode refuses to start with it (bugfix). */
export const DEV_JWT_SECRET = "dev-only-secret-change-me-please";
// Bugfix: a setting left blank ("NEEROVA_RATE_LIMIT_PER_MIN=") means "use the default". Before, Number("")
// was read as 0, which set the rate limit to zero (every request 429) or the oxygen safety floor to 0.
function num(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value); return Number.isFinite(n) ? n : fallback;
}
function str(value: string | undefined, fallback: string): string {
  return value === undefined || value.trim() === "" ? fallback : value.trim();
}
