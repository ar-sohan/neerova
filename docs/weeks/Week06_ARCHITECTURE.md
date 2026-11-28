# Neerova — Architecture (Week 6)

## Degradation path (cloud → edge → pond node)
```
Cloud planner (LLM + weather) ──fails/slow──▶ circuit OPEN ──▶ local strategy agent (edge)
            │                                                        │
            └────────────── both proposals ──▶ SafetyChecker ◀───────┘
                                                   │
                                   approved schedule pushed to the edge box (Saga)
                                                   │
                     edge offline? ──▶ compensate: plan CANCELLED, farmer alerted to run aerators manually
```
The pond-node reflex (aerator on when DO is low, timer if the probe dies) is the last tier; it arrives with the IoT work in Week 10.

## ADR-007 — Distributed patterns inside the modular monolith; defer extraction · *Accepted (W6)*
**Context:** we need fault isolation from the cloud planner and bKash, decoupled reactions to plan decisions, and consistency between the cloud plan store and the farm's edge box — usually associated with microservices.
**Decision:** We will adopt an event broker, circuit breakers with retry, a planner fallback and an orchestration saga **in-process**, keeping one deployable. Planning is the first service to extract (ADR-002).
**Alternatives:** *Extract Planning/Alerts/Payments now* — real isolation, but four developers would run Kafka, service discovery and distributed tracing for one pilot farm. *Two-phase commit for activation* — the edge box cannot hold locks over a rural 3G link.
**Consequences:** + resilience and decoupling today; + the same patterns port unchanged when calls cross the network. − in-process broker is not durable (events lost on crash) — acceptable while the plan store is the source of truth; − sagas are eventually consistent, so the UI must show "activating…".

## ADR-008 — Edge-first authority: the edge decides, the cloud advises · *Accepted (W6)*
**Context:** farms lose internet at night; a cloud-only controller would leave ponds unaerated.
**Decision:** We will push every approved schedule to the farm's edge box, which runs it locally; the cloud only proposes and records. If the push fails, the plan is not considered active.
**Alternatives:** *Cloud sends each on/off command live* — simplest, but one outage = fish kill. *Fully autonomous edge with no cloud* — loses weather data, fleet learning and remote support.
**Consequences:** + aeration survives cloud and network outages; + the cloud plan store never claims a plan that isn't running (saga). − edge boxes need their own storage, updates and monitoring; − two places hold schedule state.
