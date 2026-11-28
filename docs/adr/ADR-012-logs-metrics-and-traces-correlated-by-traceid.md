# ADR-012 — Logs, metrics and traces correlated by traceId

- **Status:** Accepted
- **Week:** 9
- **Source:** [Week09_ARCHITECTURE.md](../weeks/Week09_ARCHITECTURE.md)

## Context
a bad night (fish loss) must be reconstructable: which plan, which forecast, which alert, how long.

## Decision
We will emit structured JSON logs with a `traceId`, expose counters and latency percentiles at `/metrics`, and propagate `x-trace-id` across hops. Safety-layer verdicts are metrics (via an observer).

## Alternatives
*Plain-text logs only* — not queryable. *A full APM agent now* — cost and setup before we have production traffic.

## Consequences
+ incidents can be traced end-to-end; + the safety intervention rate is a live metric. − in-process metrics reset on restart (Prometheus/CloudWatch later); − more fields to keep consistent across modules.
