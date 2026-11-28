import { TtlCache, cacheAside } from "../performance/TtlCache";
import { MetricsRegistry } from "../observability/MetricsRegistry";
import { NightWeather, WeatherPort } from "./WeatherPort";
// Cache-aside decorator over the weather API: 500 ponds on one farm cost ONE API call per TTL window.
export class CachingWeatherProvider implements WeatherPort {
  constructor(private readonly inner: WeatherPort, private readonly cache: TtlCache<NightWeather>, private readonly metrics?: MetricsRegistry) {}
  async tonight(farmId: string): Promise<NightWeather> {
    let miss = false;
    const w = await cacheAside(this.cache, farmId, () => this.inner.tonight(farmId), () => { miss = true; });
    this.metrics?.increment(miss ? "weather.cache.miss" : "weather.cache.hit");
    return w;
  }
}
