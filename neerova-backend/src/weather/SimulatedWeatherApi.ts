import { NightWeather, WeatherPort } from "./WeatherPort";
// Stand-in for the OpenWeatherMap API: slow-ish, rate-limited and billed per call in real life.
export class SimulatedWeatherApi implements WeatherPort {
  calls = 0;
  private readonly overrides = new Map<string, Partial<NightWeather>>();
  set(farmId: string, w: Partial<NightWeather>): void { this.overrides.set(farmId, w); }
  async tonight(farmId: string): Promise<NightWeather> {
    this.calls++;
    return { farmId, nightAirTempC: 26, overcast: false, source: "openweathermap(sim)", ...this.overrides.get(farmId) };
  }
}
