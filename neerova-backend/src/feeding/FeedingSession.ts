import { FeedDispenser } from "./FeedingRoles";
import { ReadingReader } from "../monitoring/ReadingRepository";
// TEMPLATE METHOD (Week 5, owner: Anurag Sarkar). run() fixes the order of a feeding session:
//   1. check water (fixed)  2. decide amount (HOOK)  3. dispense (fixed)  4. record (fixed)
// Subclasses only override the amount; they cannot skip the oxygen check or reorder the steps.
export interface SessionResult { pondId: string; dispensedKg: number; skipped: boolean; reason: string; }
export abstract class FeedingSession {
  constructor(protected readonly readings: ReadingReader, protected readonly dispenser: FeedDispenser, private readonly minDoMgL = 3.5) {}
  run(pondId: string): SessionResult {
    const r = this.readings.latest(pondId);
    if (!r || r.dissolvedOxygenMgL < this.minDoMgL)                       // 1. fixed safety step
      return this.record({ pondId, dispensedKg: 0, skipped: true, reason: r ? "DO too low to feed" : "no reading" });
    const kg = this.amountKg(pondId);                                      // 2. hook
    if (kg <= 0) return this.record({ pondId, dispensedKg: 0, skipped: true, reason: "nothing to feed" });
    this.dispenser.dispense(pondId, kg);                                   // 3. fixed
    return this.record({ pondId, dispensedKg: kg, skipped: false, reason: this.describe() }); // 4. fixed
  }
  protected abstract amountKg(pondId: string): number;
  protected abstract describe(): string;
  protected record(result: SessionResult): SessionResult { this.log.push(result); return result; }
  readonly log: SessionResult[] = [];
}
// Fish: split the daily ration evenly across the scheduled sessions.
export class ScheduledFeedingSession extends FeedingSession {
  constructor(readings: ReadingReader, dispenser: FeedDispenser, private readonly dailyKg: (pondId: string) => number, private readonly sessions: number) { super(readings, dispenser); }
  protected amountKg(pondId: string): number { return Math.round((this.dailyKg(pondId) / this.sessions) * 10) / 10; }
  protected describe(): string { return `scheduled 1/${this.sessions} of daily ration`; }
}
// Shrimp: small fixed portions checked against feeding trays ("little and often").
export class TrayCheckFeedingSession extends FeedingSession {
  constructor(readings: ReadingReader, dispenser: FeedDispenser, private readonly portionKg: number, private readonly trayEmpty: (pondId: string) => boolean) { super(readings, dispenser); }
  protected amountKg(pondId: string): number { return this.trayEmpty(pondId) ? this.portionKg : 0; }
  protected describe(): string { return "tray-check portion"; }
}
