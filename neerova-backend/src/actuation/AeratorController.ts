import { ValidationError } from "../shared/errors";
// RECEIVER for actuation commands: knows how many aerators are running in each pond. In production
// this publishes to `farm/{farmId}/pond/{pondId}/cmd` on MQTT (Week 10); here it keeps state in memory.
export class AeratorController {
  private readonly running = new Map<string, number>();
  constructor(private readonly capacityOf: (pondId: string) => number) {}
  runningIn(pondId: string): number { return this.running.get(pondId) ?? 0; }
  setRunning(pondId: string, count: number): void {
    const max = this.capacityOf(pondId);
    if (!Number.isInteger(count) || count < 0 || count > max) throw new ValidationError(`running must be an integer 0–${max}`);
    this.running.set(pondId, count);
  }
}
