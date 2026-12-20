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
  /**
   * Week 16: the Prometheus text exposition format, served at GET /metrics/prometheus so a Prometheus
   * server (or Grafana Cloud's free tier) can scrape Neerova every 15 s and draw dashboards and alerts.
   * Counters become "<name>_total"; latency samples become a summary with p50/p95/p99 quantiles.
   */
  toPrometheus(prefix = "neerova"): string {
    const name = (n: string) => `${prefix}_${n.replace(/[^a-zA-Z0-9_]/g, "_")}`;
    const lines: string[] = [];
    for (const [k, v] of this.counters) {
      const n = `${name(k)}_total`;
      lines.push(`# TYPE ${n} counter`, `${n} ${v}`);
    }
    for (const [k, v] of this.samples) {
      const n = `${name(k)}_ms`;
      lines.push(`# TYPE ${n} summary`);
      for (const q of [50, 95, 99]) lines.push(`${n}{quantile="${q / 100}"} ${this.percentile(k, q)}`);
      lines.push(`${n}_count ${v.length}`, `${n}_sum ${v.reduce((s, x) => s + x, 0)}`);
    }
    return lines.join("\n") + "\n";
  }
}

function r(n: number): number { return Math.round(n * 100) / 100; }
