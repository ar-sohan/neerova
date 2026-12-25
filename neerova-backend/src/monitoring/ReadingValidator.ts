import { WaterReading } from "./WaterReading";
import { Clock } from "../shared/types";
// SRP: one reason to change — the physical plausibility limits of the probes.
// Bugfix: with a clock, a reading stamped in the future is refused too. A box with a wrong clock that
// sent "2030-01-01" used to count as fresh for years and so defeated the stale-sensor fail-safe.
export class ReadingValidator {
  constructor(private readonly clock?: Clock, private readonly maxClockSkewMin = 5) {}
  problems(r: WaterReading): string[] {
    const out: string[] = [];
    if (!(r.takenAt instanceof Date) || Number.isNaN(r.takenAt.getTime())) out.push("takenAt must be a valid time");
    else if (this.clock && r.takenAt.getTime() - this.clock.now().getTime() > this.maxClockSkewMin * 60_000)
      out.push(`takenAt is more than ${this.maxClockSkewMin} min in the future (check the sensor's clock)`);
    if (!Number.isFinite(r.dissolvedOxygenMgL) || r.dissolvedOxygenMgL < 0 || r.dissolvedOxygenMgL > 20) out.push("dissolved oxygen must be 0–20 mg/L");
    if (!Number.isFinite(r.temperatureC) || r.temperatureC < 0 || r.temperatureC > 45) out.push("temperature must be 0–45 °C");
    if (!Number.isFinite(r.ph) || r.ph < 0 || r.ph > 14) out.push("pH must be 0–14");
    return out;
  }
  isPlausible(r: WaterReading): boolean { return this.problems(r).length === 0; }
}
