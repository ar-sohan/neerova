import { Logger } from "../shared/types";
import { KeyValueStore } from "../persistence/KeyValueStore";
import { NightWeather, WeatherPort } from "./WeatherPort";
// SECOND-LEVEL WEATHER CACHE (Week 15). Week 9's TtlCache lives inside one process; with two API
// instances, each would call the weather API once per farm. This decorator shares the answer through
// the key-value store (Redis), so the whole cluster pays for ONE call per farm per TTL window.
// Layering in the composition root:  local TtlCache  →  SharedWeatherCache (Redis)  →  weather API.
// A Redis failure is not a weather failure: we log it and ask the API directly.
export class SharedWeatherCache implements WeatherPort {
  constructor(private readonly inner: WeatherPort, private readonly kv: KeyValueStore, private readonly ttlMs: number, private readonly logger?: Logger) {}
  async tonight(farmId: string): Promise<NightWeather> {
    const key = `weather:${farmId}`;
    try {
      const hit = await this.kv.get(key);
      if (hit) return JSON.parse(hit) as NightWeather;
    } catch (err) { this.warn(err); }
    const fresh = await this.inner.tonight(farmId);
    this.kv.set(key, JSON.stringify(fresh), this.ttlMs).catch((err) => this.warn(err));
    return fresh;
  }
  private warn(err: unknown): void { this.logger?.warn("redis.weather_cache_unavailable", { error: err instanceof Error ? err.message : String(err) }); }
}
