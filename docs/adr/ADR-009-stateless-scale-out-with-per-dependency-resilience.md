# ADR-009 — Stateless scale-out with per-dependency resilience

- **Status:** Accepted
- **Week:** 8
- **Source:** [Week08_ARCHITECTURE.md](../weeks/Week08_ARCHITECTURE.md)

## Context
dusk is a thundering herd (every pond plans at once); dependencies (LLM API, bKash, SMS) fail independently.

## Decision
We will keep API instances stateless behind an ALB (ASG 2–8), shard readings by pondId with consistent hashing, and give each external dependency its own bulkhead, timeout and circuit breaker.

## Alternatives
*Vertical scaling only* — simple, but a ceiling and a single point of failure. *One shared thread pool / no bulkheads* — fewer knobs, but one slow dependency takes everything down. *`hash % N` sharding* — remaps most ponds on every resize.

## Consequences
+ near-linear scale-out; + failures stay contained. − more configuration (limits per dependency) to tune; − shard rebalancing still needs a data move for the ~1/N ponds that change owner.
