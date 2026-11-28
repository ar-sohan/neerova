# Neerova — Architecture (Week 9)

## Latency, throughput, capacity
Adding API instances raises throughput (ponds planned per minute) but not the latency of one plan.
We track p95/p99 (`/metrics`), never only the mean. Caching targets: weather (minutes), species profiles
(static), latest readings (Proxy, refreshed on write). Live readings are **not** cache-aside: they are
written straight into the latest-reading store.

## Request pipeline (secured mode)
```
tracing → JSON body (32 kb limit) → request log → authenticate → rate limit → edge scope → router
   → :farmId/:pondId/:planId guards (403) → controller (DTO validation 400) → application → domain
```

## ADR-010 — Cache-aside with TTL for third-party reference data · *Accepted (W9)*
**Context:** at dusk every pond plans at once; OpenWeatherMap is rate-limited and billed per call; weather changes slowly.
**Decision:** We will cache tonight's weather per farm with cache-aside and a 30-minute TTL, as a decorator over `WeatherPort`, recording hit/miss metrics.
**Alternatives:** *Write-through* — we don't write weather. *No cache* — N calls per farm per night, rate-limit risk. *Cache without TTL* — stale forecasts forever.
**Consequences:** + one call per farm per window; + planning still works if the API fails (weather is optional and the rule stays pessimistic). − up to 30 min staleness; − an in-process cache is per instance (moves to Redis when we scale out).

## ADR-011 — Zero-Trust: OTP + short-lived JWT for people, per-farm API keys for edge boxes · *Accepted (W9)*
**Context:** farmers use cheap Android phones and SMS; edge boxes post readings unattended; a leaked credential must not expose other farms.
**Decision:** We will authenticate every request: phone OTP → 15-minute HS256 JWT for farmers/officers; hashed, farm-scoped API keys for edge boxes (readings only); token-bucket rate limiting per principal; farm-scoped authorisation on every `:farmId`, `:pondId`, `:planId`.
**Alternatives:** *Passwords* — poor fit for farmers, password reuse. *Sessions in Redis* — server state on every request; JWT keeps the API stateless (ADR-009). *Network trust (VPN for edge boxes)* — castle-and-moat; one compromised box sees everything.
**Consequences:** + a stolen edge key can only add readings to one farm; + stateless scale-out. − JWTs cannot be revoked before expiry (hence 15 min + refresh later); − SMS OTP depends on Twilio availability and costs money per login; − the secret must move to Secrets Manager before production.

## ADR-012 — Logs, metrics and traces correlated by traceId · *Accepted (W9)*
**Context:** a bad night (fish loss) must be reconstructable: which plan, which forecast, which alert, how long.
**Decision:** We will emit structured JSON logs with a `traceId`, expose counters and latency percentiles at `/metrics`, and propagate `x-trace-id` across hops. Safety-layer verdicts are metrics (via an observer).
**Alternatives:** *Plain-text logs only* — not queryable. *A full APM agent now* — cost and setup before we have production traffic.
**Consequences:** + incidents can be traced end-to-end; + the safety intervention rate is a live metric. − in-process metrics reset on restart (Prometheus/CloudWatch later); − more fields to keep consistent across modules.
