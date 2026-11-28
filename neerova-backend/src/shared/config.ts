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
  };
}
function num(value: string | undefined, fallback: number): number {
  const n = Number(value); return value !== undefined && Number.isFinite(n) ? n : fallback;
}
