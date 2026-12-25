import { ReadingRepository } from "./ReadingRepository";
import { WaterReading } from "./WaterReading";
// DIP payoff: an in-memory store behind the same interface a Redis (latest, AP) +
// PostgreSQL/TimescaleDB (history) adapter will implement later. No service changes then.
export class InMemoryReadingRepository implements ReadingRepository {
  private readonly byPond = new Map<string, WaterReading[]>();
  // Bugfix: readings are kept in time order, not arrival order. "Latest" now means the newest
  // measurement, so a backlog flushed late by an edge box cannot replace a newer reading, and the
  // answer is the same after a restart (the database reloads history sorted by taken_at).
  append(reading: WaterReading): void {
    const list = this.byPond.get(reading.pondId) ?? [];
    let i = list.length;
    while (i > 0 && list[i - 1].takenAt.getTime() > reading.takenAt.getTime()) i--;
    list.splice(i, 0, reading);
    this.byPond.set(reading.pondId, list);
  }
  latest(pondId: string): WaterReading | undefined {
    const list = this.byPond.get(pondId);
    return list && list.length ? list[list.length - 1] : undefined;
  }
  history(pondId: string, limit: number): WaterReading[] { return (this.byPond.get(pondId) ?? []).slice(-limit); }
}
