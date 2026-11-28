# Neerova — Architecture (Week 8)

## CAP, refined
P is not optional between the cloud, the edge box and pond nodes on a rural 3G link. During a partition:
- **Approved plans, command log, payments → C** (PostgreSQL). Refuse to approve rather than approve twice.
- **Latest readings → A** (Redis, sharded). Serve a slightly stale value; the sensor-health rule rejects data older than 30 min.
- **The edge box → A for actuation.** It keeps aerating on its last schedule (or the reflex) while partitioned — ADR-008.

## Mini-ATAM (6 steps)
1. **Architecture presented:** modular monolith (ADR-002) + edge box (ADR-008); propose → verify → act.
2. **Approaches:** deterministic safety layer, pessimistic forecast, circuit breaker + fallback, bulkheads, sharded readings, cache proxy, saga.
3. **Utility tree (priority H/M/L):**
   - Safety (H,H): "an agent error or a dead probe never produces an approved plan that lets forecast DO fall below the species minimum".
   - Availability (H,M): "cloud planner down at dusk → plans still produced within 10 min (local fallback)".
   - Performance (M,M): "1,000 ponds verified with p99 < 5 ms each".
   - Cost (M,L): "safety repairs add < 30 % energy over the agent's proposal on normal nights".
4. **Analysis:**
   - *Sensitivity point:* `forecastUncertainty` (1.2). Every +0.1 adds aerator-hours on marginal nights.
   - *Sensitivity point:* reading-cache freshness vs `maxReadingAgeMin`.
   - *Trade-off point:* **safety margin vs energy cost** — a more pessimistic forecast is safer but more expensive. We favour safety, and measure the cost (analytics observer's intervention rate).
   - *Trade-off point:* cloud planner quality vs availability — the fallback is cheaper-to-run but cruder; the safety layer bounds the risk.
5. **Risks:** R1 the in-process broker loses events on a crash; R2 one edge box per farm is a single point of failure; R3 forecaster parameters are not yet calibrated on real ponds. **Non-risks:** planning latency; payment double-charge (idempotency).
6. **Presented:** mitigations — R1 durable broker when Alerts is extracted; R2 pond-node reflex (W10); R3 shadow-mode field trial.

## ADR-009 — Stateless scale-out with per-dependency resilience · *Accepted (W8)*
**Context:** dusk is a thundering herd (every pond plans at once); dependencies (LLM API, bKash, SMS) fail independently.
**Decision:** We will keep API instances stateless behind an ALB (ASG 2–8), shard readings by pondId with consistent hashing, and give each external dependency its own bulkhead, timeout and circuit breaker.
**Alternatives:** *Vertical scaling only* — simple, but a ceiling and a single point of failure. *One shared thread pool / no bulkheads* — fewer knobs, but one slow dependency takes everything down. *`hash % N` sharding* — remaps most ponds on every resize.
**Consequences:** + near-linear scale-out; + failures stay contained. − more configuration (limits per dependency) to tune; − shard rebalancing still needs a data move for the ~1/N ponds that change owner.
