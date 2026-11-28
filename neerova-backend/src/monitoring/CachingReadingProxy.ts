import { Logger } from "../shared/types";
import { ReadingRepository } from "./ReadingRepository";
import { WaterReading } from "./WaterReading";
// PROXY (Week 4). Same ReadingRepository interface, so WaterQualityService and the planner cannot
// tell the difference. It keeps the latest reading per pond in memory (the role Redis plays in
// production, AP side of ADR-000) and only goes to the real store on a miss. append() writes
// through and refreshes the cache, so "latest" is never stale.
export class CachingReadingProxy implements ReadingRepository {
  private readonly latestCache = new Map<string, WaterReading>();
  private hits = 0;
  private misses = 0;
  constructor(private readonly real: ReadingRepository, private readonly logger?: Logger) {}
  append(reading: WaterReading): void { this.real.append(reading); this.latestCache.set(reading.pondId, reading); }
  latest(pondId: string): WaterReading | undefined {
    const cached = this.latestCache.get(pondId);
    if (cached) { this.hits++; return cached; }
    this.misses++;
    this.logger?.info("reading_cache.miss", { pondId });
    const r = this.real.latest(pondId);
    if (r) this.latestCache.set(pondId, r);
    return r;
  }
  history(pondId: string, limit: number): WaterReading[] { return this.real.history(pondId, limit); }
  stats(): { hits: number; misses: number } { return { hits: this.hits, misses: this.misses }; }
}
