import { test } from "node:test"; import assert from "node:assert/strict";
import { MetricsRegistry } from "../src/observability/MetricsRegistry";
import { Tracer } from "../src/observability/Tracer";
test("metrics report percentiles, not just the mean", () => {
  const m = new MetricsRegistry();
  for (let i = 1; i <= 100; i++) m.observe("plan.ms", i);
  const s = m.snapshot().latencies["plan.ms"];
  assert.equal(s.count, 100); assert.equal(s.p50, 51); assert.equal(s.p99, 100);
});
test("spans share a traceId across hops", () => {
  let t = 0; const tr = new Tracer({ now: () => new Date(t) });
  const a = tr.startSpan("api"); const b = tr.startSpan("safety", a.traceId); t = 7; b.end(); a.end();
  assert.equal(tr.spans(a.traceId).length, 2); assert.equal(tr.spans(a.traceId)[0].durationMs, 7);
});
