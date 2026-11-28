import { WaterReading } from "./WaterReading";
// SRP: one reason to change — the physical plausibility limits of the probes.
export class ReadingValidator {
  problems(r: WaterReading): string[] {
    const out: string[] = [];
    if (!Number.isFinite(r.dissolvedOxygenMgL) || r.dissolvedOxygenMgL < 0 || r.dissolvedOxygenMgL > 20) out.push("dissolved oxygen must be 0–20 mg/L");
    if (!Number.isFinite(r.temperatureC) || r.temperatureC < 0 || r.temperatureC > 45) out.push("temperature must be 0–45 °C");
    if (!Number.isFinite(r.ph) || r.ph < 0 || r.ph > 14) out.push("pH must be 0–14");
    return out;
  }
  isPlausible(r: WaterReading): boolean { return this.problems(r).length === 0; }
}
