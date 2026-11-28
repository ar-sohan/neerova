# ADR-007 — Distributed patterns inside the modular monolith; defer extraction

- **Status:** Accepted
- **Week:** 6
- **Source:** [Week06_ARCHITECTURE.md](../weeks/Week06_ARCHITECTURE.md)

## Context
we need fault isolation from the cloud planner and bKash, decoupled reactions to plan decisions, and consistency between the cloud plan store and the farm's edge box — usually associated with microservices.

## Decision
We will adopt an event broker, circuit breakers with retry, a planner fallback and an orchestration saga **in-process**, keeping one deployable. Planning is the first service to extract (ADR-002).

## Alternatives
*Extract Planning/Alerts/Payments now* — real isolation, but four developers would run Kafka, service discovery and distributed tracing for one pilot farm. *Two-phase commit for activation* — the edge box cannot hold locks over a rural 3G link.

## Consequences
+ resilience and decoupling today; + the same patterns port unchanged when calls cross the network. − in-process broker is not durable (events lost on crash) — acceptable while the plan store is the source of truth; − sagas are eventually consistent, so the UI must show "activating…".
