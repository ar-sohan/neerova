import { test } from "node:test"; import assert from "node:assert/strict";
import { TtlCache } from "../src/performance/TtlCache";
import { CachingWeatherProvider } from "../src/weather/CachingWeatherProvider";
import { SimulatedWeatherApi } from "../src/weather/SimulatedWeatherApi";
import { MetricsRegistry } from "../src/observability/MetricsRegistry";
function clock() { let t = 0; return { clock: { now: () => new Date(t) }, advance: (ms: number) => { t += ms; } }; }
test("TTL cache expires entries deterministically", () => {
  const { clock: c, advance } = clock(); const cache = new TtlCache<number>(1000, c);
  cache.set("k", 1); advance(999); assert.equal(cache.get("k"), 1); advance(1); assert.equal(cache.get("k"), undefined);
});
test("cache-aside weather: many ponds, one API call per farm per TTL window", async () => {
  const { clock: c, advance } = clock(); const api = new SimulatedWeatherApi(); const m = new MetricsRegistry();
  const w = new CachingWeatherProvider(api, new TtlCache(30 * 60_000, c), m);
  for (let i = 0; i < 50; i++) await w.tonight("farm_01");
  assert.equal(api.calls, 1); assert.equal(m.counter("weather.cache.hit"), 49);
  advance(30 * 60_000); await w.tonight("farm_01"); assert.equal(api.calls, 2);
});
