import { Clock } from "../shared/types";
// Token bucket per caller (Week 9). Protects the API from a misbehaving edge box or a brute-force OTP
// attempt. Each key refills steadily up to `capacity`; a request takes a token or gets 429.
export class RateLimiter {
  private readonly buckets = new Map<string, { tokens: number; last: number }>();
  private calls = 0;
  constructor(private readonly capacity: number, private readonly refillPerSec: number, private readonly clock: Clock = { now: () => new Date() }) {}
  tryConsume(key: string, cost = 1): boolean {
    const now = this.clock.now().getTime();
    const b = this.buckets.get(key) ?? { tokens: this.capacity, last: now };
    b.tokens = Math.min(this.capacity, b.tokens + ((now - b.last) / 1000) * this.refillPerSec);
    b.last = now;
    const ok = b.tokens >= cost;
    if (ok) b.tokens -= cost;
    this.buckets.set(key, b);
    if (++this.calls % 1000 === 0) this.prune(now);
    return ok;
  }
  /** Bugfix (memory): a bucket that would be full again carries no information, so it can be dropped. */
  private prune(now: number): void {
    for (const [key, b] of this.buckets) if (b.tokens + ((now - b.last) / 1000) * this.refillPerSec >= this.capacity) this.buckets.delete(key);
  }
  size(): number { return this.buckets.size; }
}
