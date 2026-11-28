// OBSERVABILITY — metrics pillar (Week 9): counters and latency samples with percentiles (p95/p99,
// never just the mean). Exposed at GET /metrics; Prometheus/CloudWatch in production.
export class MetricsRegistry {
  private readonly counters = new Map<string, number>();
  private readonly samples = new Map<string, number[]>();
  increment(name: string, by = 1): void { this.counters.set(name, (this.counters.get(name) ?? 0) + by); }
  observe(name: string, ms: number): void { const s = this.samples.get(name) ?? []; s.push(ms); if (s.length > 1000) s.shift(); this.samples.set(name, s); }
  counter(name: string): number { return this.counters.get(name) ?? 0; }
  percentile(name: string, p: number): number {
    const s = [...(this.samples.get(name) ?? [])].sort((a, b) => a - b);
    return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : 0;
  }
  snapshot() {
    const counters = Object.fromEntries(this.counters);
    const latencies: Record<string, { count: number; p50: number; p95: number; p99: number }> = {};
    for (const [k, v] of this.samples) latencies[k] = { count: v.length, p50: r(this.percentile(k, 50)), p95: r(this.percentile(k, 95)), p99: r(this.percentile(k, 99)) };
    return { counters, latencies };
  }
}
function r(n: number): number { return Math.round(n * 100) / 100; }
