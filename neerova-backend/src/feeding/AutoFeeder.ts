import { ValidationError } from "../shared/errors";
import { FeedDispenser, FeedReporter } from "./FeedingRoles";
// A pond-side auto-feeder (stand-in for the ESP32 feeder relay). It dispenses and keeps a log.
export class AutoFeeder implements FeedDispenser, FeedReporter {
  private readonly log = new Map<string, number>();
  dispense(pondId: string, kg: number): void {
    if (!(kg > 0)) throw new ValidationError("feed amount must be positive");
    this.log.set(pondId, (this.log.get(pondId) ?? 0) + kg);
  }
  totalDispensedKg(pondId: string): number { return this.log.get(pondId) ?? 0; }
}
