import { Logger } from "../shared/types";
import { ReadingRepository } from "../monitoring/ReadingRepository";
import { WaterReading } from "../monitoring/WaterReading";
import { KeyValueStore } from "./KeyValueStore";
// LATEST READING PER POND IN REDIS (Week 15). Decorator over any ReadingRepository: every append is
// mirrored to the key-value store as "reading:latest:<pondId>" with a TTL, so another API instance, a
// dashboard or a restarted process can see the newest sample immediately.
// Writes to Redis are fire-and-forget: if Redis is down we log it and carry on (AP data, ADR-000).
const PREFIX = "reading:latest:";
interface Stored { pondId: string; sensorId: string; doMgL: number; tempC: number; ph: number; takenAt: string; }

export class SharedLatestReadings implements ReadingRepository {
  constructor(private readonly inner: ReadingRepository, private readonly kv: KeyValueStore, private readonly ttlMs: number, private readonly logger?: Logger) {}

  /** Fills `inner` with the latest reading of every pond that Redis knows and `inner` does not. */
  static async hydrate(kv: KeyValueStore, inner: ReadingRepository): Promise<number> {
    let n = 0;
    for (const key of await kv.keys(PREFIX)) {
      const raw = await kv.get(key);
      if (!raw) continue;
      const s = JSON.parse(raw) as Stored;
      const known = inner.latest(s.pondId);
      if (!known || known.takenAt.getTime() < Date.parse(s.takenAt)) {
        inner.append(new WaterReading(s.pondId, s.sensorId, s.doMgL, s.tempC, s.ph, new Date(s.takenAt))); n++;
      }
    }
    return n;
  }

  append(r: WaterReading): void {
    this.inner.append(r);
    const value: Stored = { pondId: r.pondId, sensorId: r.sensorId, doMgL: r.dissolvedOxygenMgL, tempC: r.temperatureC, ph: r.ph, takenAt: r.takenAt.toISOString() };
    this.kv.set(PREFIX + r.pondId, JSON.stringify(value), this.ttlMs)
      .catch((err) => this.logger?.warn("redis.write_failed", { key: PREFIX + r.pondId, error: err instanceof Error ? err.message : String(err) }));
  }
  latest(pondId: string): WaterReading | undefined { return this.inner.latest(pondId); }
  history(pondId: string, limit: number): WaterReading[] { return this.inner.history(pondId, limit); }
}
