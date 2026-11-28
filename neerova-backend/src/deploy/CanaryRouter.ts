import { createHash } from "crypto";
// CANARY RELEASE (Week 13). A new planner version (e.g. a new LLM prompt/model) gets a small share of
// PONDS — sticky by pondId, so one pond doesn't flip between versions night to night. The ramp
// 5% -> 25% -> 50% -> 100% only continues while the canary's SAFETY metric is no worse than stable;
// otherwise it rolls back to 0% automatically.
export type Track = "stable" | "canary";
export interface CanaryOptions { percent: number; minSamples?: number; maxExtraInterventionRate?: number; }
export class CanaryRouter {
  private percent: number;
  private readonly stats = { stable: { n: 0, bad: 0 }, canary: { n: 0, bad: 0 } };
  rolledBack = false;
  constructor(private readonly opts: CanaryOptions) {
    if (opts.percent < 0 || opts.percent > 100) throw new Error("percent must be 0..100");
    this.percent = opts.percent;
  }
  get canaryPercent(): number { return this.percent; }
  trackFor(pondId: string): Track {
    const bucket = createHash("sha1").update(pondId).digest().readUInt16BE(0) % 100;
    return bucket < this.percent ? "canary" : "stable";
  }
  /** Record the safety layer's verdict for a plan produced on `track`. REPAIRED/REJECTED count as interventions. */
  observe(track: Track, verdict: string): void {
    const s = this.stats[track]; s.n++; if (verdict !== "APPROVED") s.bad++;
    this.evaluate();
  }
  promote(nextPercent: number): void { if (!this.rolledBack) this.percent = Math.min(100, Math.max(this.percent, nextPercent)); }
  rates() { const r = (x: { n: number; bad: number }) => (x.n ? x.bad / x.n : 0); return { stable: r(this.stats.stable), canary: r(this.stats.canary), samples: { ...this.stats } }; }
  private evaluate(): void {
    const min = this.opts.minSamples ?? 10, extra = this.opts.maxExtraInterventionRate ?? 0.1;
    if (this.stats.canary.n < min) return;
    const { stable, canary } = this.rates();
    if (canary > stable + extra) { this.percent = 0; this.rolledBack = true; }
  }
}
