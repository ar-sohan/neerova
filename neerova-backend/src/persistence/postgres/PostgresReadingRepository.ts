import { ReadingRepository } from "../../monitoring/ReadingRepository";
import { WaterReading } from "../../monitoring/WaterReading";
import { SqlClient } from "../SqlClient";
import { SqlWriteQueue } from "../SqlWriteQueue";
// Reading HISTORY in PostgreSQL (Week 15). Every sample is appended to the `readings` table (the
// TimescaleDB role from the case study; plain PostgreSQL is enough at pilot scale). The fast path
// stays in memory: `inner` is the sharded, cached repository from Weeks 4 and 8.
// Readings use their OWN write queue, so a burst of sensor data never delays a plan's commit.
export class PostgresReadingRepository implements ReadingRepository {
  constructor(private readonly inner: ReadingRepository, private readonly queue: SqlWriteQueue) {}

  /** Re-fills `inner` with the newest `perPond` readings of every pond, oldest first. */
  static async hydrate(db: SqlClient, inner: ReadingRepository, perPond = 48): Promise<number> {
    const { rows } = await db.query<ReadingRow>(
      `SELECT pond_id, sensor_id, do_mg_l, temperature_c, ph, taken_at FROM (
         SELECT *, row_number() OVER (PARTITION BY pond_id ORDER BY taken_at DESC) AS rn FROM readings) t
       WHERE rn <= $1 ORDER BY taken_at`, [perPond]);
    for (const r of rows) inner.append(new WaterReading(r.pond_id, r.sensor_id, r.do_mg_l, r.temperature_c, r.ph, new Date(r.taken_at)));
    return rows.length;
  }

  append(reading: WaterReading): void {
    this.inner.append(reading);
    this.queue.enqueue({ sql: `INSERT INTO readings (pond_id, sensor_id, do_mg_l, temperature_c, ph, taken_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      params: [reading.pondId, reading.sensorId, reading.dissolvedOxygenMgL, reading.temperatureC, reading.ph, reading.takenAt.toISOString()] });
  }
  latest(pondId: string): WaterReading | undefined { return this.inner.latest(pondId); }
  history(pondId: string, limit: number): WaterReading[] { return this.inner.history(pondId, limit); }
}
interface ReadingRow { pond_id: string; sensor_id: string; do_mg_l: number; temperature_c: number; ph: number; taken_at: Date; }
