# ADR-022 — Transactional outbox for plan events

- **Status:** Accepted
- **Week:** 15
- **Source:** [Week15_ARCHITECTURE.md](../weeks/Week15_ARCHITECTURE.md)
- **Refines:** ADR-007 (distributed patterns inside the modular monolith)

## Context
Plan events (`plan.approved`, `plan.rejected`, `plan.activated`) feed the decision ledger, farmer alerts, analytics and the canary. With the in-process broker, a crash between saving a plan and delivering its event meant the ledger and the farmer never heard about it: the "dual write" problem.

## Decision
We will publish through an `OutboxEventBroker`: each event is written to the `outbox` table through the same write queue as the plan, so plan row and event row commit in one transaction; only then is the event delivered to subscribers and marked dispatched. At start-up, `replayPending()` delivers events that were committed but never marked. Without a database the plain `EventBroker` is used, as before.

## Alternatives
*Publish first, then save*: the farmer could be told about a plan that was never stored. *Two-phase commit with a message broker*: heavy, and we have no external broker yet. *Change data capture (Debezium)*: excellent at scale, far too much infrastructure for one pilot farm.

## Consequences
+ No committed plan decision can be silently lost. + The same outbox table is ready to feed a real broker (Kafka, SQS) later: a relay would read it instead of in-process subscribers. − Delivery is **at-least-once**: after a crash at the wrong moment, a subscriber can see an event twice (the ledger would then hold a duplicate entry, which is visible and harmless). − One extra row per event; a periodic clean-up of old dispatched rows will be needed.
