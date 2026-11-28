import { ValidationError } from "../shared/errors";
import { Logger } from "../shared/types";
import { ReadingRepository } from "./ReadingRepository";
import { ReadingValidator } from "./ReadingValidator";
import { WaterReading, WaterStatus } from "./WaterReading";
// Water-quality monitoring (owner: Adnan Akib). One reason to change: how readings are accepted
// and classified. It does not alert anyone — the use case decides what to do with the status.
export interface Thresholds { warningDoMgL: number; criticalDoMgL: number; }
export class WaterQualityService {
  constructor(
    private readonly readings: ReadingRepository,
    private readonly validator: ReadingValidator,
    private readonly thresholds: Thresholds | ((pondId: string) => Thresholds), // W3: per-species
    private readonly logger: Logger,
  ) {}
  record(reading: WaterReading): WaterStatus {
    const problems = this.validator.problems(reading);
    if (problems.length) throw new ValidationError(`Rejected reading from ${reading.sensorId}: ${problems.join("; ")}`);
    this.readings.append(reading);
    const status = this.classify(reading);
    this.logger.info("reading.recorded", { pondId: reading.pondId, do: reading.dissolvedOxygenMgL, status });
    return status;
  }
  classify(r: WaterReading): WaterStatus {
    const t = typeof this.thresholds === "function" ? this.thresholds(r.pondId) : this.thresholds;
    if (r.dissolvedOxygenMgL < t.criticalDoMgL) return "CRITICAL";
    if (r.dissolvedOxygenMgL < t.warningDoMgL || r.ph < 6.5 || r.ph > 9) return "WARNING";
    return "OK";
  }
  latest(pondId: string): WaterReading | undefined { return this.readings.latest(pondId); }
}
