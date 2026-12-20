import { FetchLike } from "../ai/OpenAiCompatibleLlm";
import { NightWeather, WeatherPort } from "../weather/WeatherPort";
// REAL WEATHER (Week 16, ADR-027): the OpenWeatherMap 5-day / 3-hour forecast API behind the same
// WeatherPort the simulator implemented. A free API key is enough for a pilot (calls are cached per farm
// by Week 9's TtlCache and Week 15's shared Redis cache, so 500 ponds cost one call per TTL window).
//   GET https://api.openweathermap.org/data/2.5/forecast?lat=..&lon=..&appid=KEY&units=metric
// We read the next 12 hours (four 3-hour entries): average air temperature, and "overcast" when the
// average cloud cover is at least 70 %. Overcast evenings mean weak photosynthesis and a deeper dawn dip.
export interface FarmLocation { lat: number; lon: number; }
interface ForecastEntry { dt: number; main: { temp: number }; clouds: { all: number }; }

export class OpenWeatherMapApi implements WeatherPort {
  constructor(private readonly apiKey: string, private readonly locate: (farmId: string) => FarmLocation | undefined,
    private readonly fetchImpl?: FetchLike, private readonly baseUrl = "https://api.openweathermap.org/data/2.5") {
    if (!apiKey) throw new Error("an OpenWeatherMap API key is required (OPENWEATHERMAP_API_KEY)");
  }
  async tonight(farmId: string): Promise<NightWeather> {
    const loc = this.locate(farmId);
    if (!loc) throw new Error(`no coordinates configured for ${farmId} (NEEROVA_FARM_LOCATIONS)`);
    const url = `${this.baseUrl}/forecast?lat=${loc.lat}&lon=${loc.lon}&units=metric&cnt=4&appid=${encodeURIComponent(this.apiKey)}`;
    const f = this.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    const res = await f(url, { method: "GET", headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`OpenWeatherMap answered HTTP ${res.status}`);
    const list = ((await res.json()) as { list?: ForecastEntry[] }).list ?? [];
    if (list.length === 0) throw new Error("OpenWeatherMap returned no forecast entries");
    const next = list.slice(0, 4);
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    return {
      farmId,
      nightAirTempC: Math.round(avg(next.map((e) => e.main.temp)) * 10) / 10,
      overcast: avg(next.map((e) => e.clouds.all)) >= 70,
      source: "openweathermap",
    };
  }
}

/** Parses NEEROVA_FARM_LOCATIONS, e.g. "farm_01:24.75:90.41,farm_02:24.10:90.20". */
export function parseFarmLocations(raw: string | undefined): Map<string, FarmLocation> {
  const out = new Map<string, FarmLocation>();
  for (const part of (raw ?? "").split(",").map((p) => p.trim()).filter(Boolean)) {
    const [farmId, lat, lon] = part.split(":");
    const la = Number(lat), lo = Number(lon);
    if (!farmId || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) throw new Error(`bad farm location "${part}"`);
    out.set(farmId, { lat: la, lon: lo });
  }
  return out;
}
