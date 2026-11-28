# ADR-002 — Start as a modular monolith

- **Status:** Accepted
- **Week:** 2
- **Source:** [Week02_ARCHITECTURE.md](../weeks/Week02_ARCHITECTURE.md)

## Context
team of 4, service boundaries still uncertain, a single pilot farm initially.

## Decision
We will ship one deployable with strict module boundaries (monitoring, planning+safety, feeding, alerts, payments). Migration path: 1 EC2 → 2–3 EC2 behind an ALB → extract **Planning** first (LLM calls, CPU) → Alerts → Payments → Monitoring ingest.

## Alternatives
*Microservices now* — independent scaling, but distributed transactions and ops cost before we know the seams. *Serverless functions* — cheap at idle, but cold starts at dusk planning time.

## Consequences
+ one build, one deploy, easy debugging; + extraction is cheap because modules only talk through interfaces. − everything scales together; − one bad deploy affects all modules.
