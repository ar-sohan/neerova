import { ReadingRepository } from "./ReadingRepository";
import { WaterReading } from "./WaterReading";
// DIP payoff: an in-memory store behind the same interface a Redis (latest, AP) +
// PostgreSQL/TimescaleDB (history) adapter will implement later. No service changes then.
export class InMemoryReadingRepository implements ReadingRepository {
  private readonly byPond = new Map<string, WaterReading[]>();
  append(reading: WaterReading): void {
    const list = this.byPond.get(reading.pondId) ?? [];
    list.push(reading);
    this.byPond.set(reading.pondId, list);
  }
  latest(pondId: string): WaterReading | undefined {
    const list = this.byPond.get(pondId);
    return list && list.length ? list[list.length - 1] : undefined;
  }
  history(pondId: string, limit: number): WaterReading[] { return (this.byPond.get(pondId) ?? []).slice(-limit); }
}
