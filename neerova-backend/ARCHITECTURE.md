# Neerova — Architecture & Decision Log (cumulative, up to Week 13)

Week-by-week snapshots live in `docs/weeks/`. Newest week first.

## Weeks 12–13

### Consolidation
The full C4 model is in [`docs/C4_Model.md`](../C4_Model.md), every decision in
[`docs/ADR_Log.md`](../ADR_Log.md) (one file per ADR in `docs/adr/`), and the mini-ATAM review in
[`docs/Architecture_Review.md`](../Architecture_Review.md).

### Deployment strategy
| Change | Strategy | Why |
|---|---|---|
| Routine API release (bug fixes, new endpoints) | **Blue-green** behind the ALB | Instant switch and instant rollback; the API is stateless (ADR-009). |
| New planner version (prompt, model, strategy) | **Canary by pond** (`CanaryRouter`) 5 → 25 → 50 → 100 % | Risk is in *behaviour*, not crashes. Sticky per pond; automatic rollback when the canary's safety-intervention rate exceeds stable's by > 10 points. |
| Edge-box software | Staged OTA: 1 farm → 10 % → all | Physical devices; a bad update must not brick a farm overnight. |

### ADR-018 — Serverless only for bursty, stateless jobs · *Accepted (W13)*
**Context:** dusk planning is a once-a-day burst per farm; alert fan-out is spiky; MQTT ingestion and the edge loop are long-lived and latency-critical.
**Decision:** We will run the nightly planning batch (EventBridge → one invocation per farm) and alert fan-out (SQS batch with partial-failure reporting) as Lambda-style handlers over the same Facade/use cases; the API, MQTT ingestion and edge software stay on servers/devices.
**Alternatives:** *Everything serverless* — cold starts and connection limits hurt MQTT and WebSockets; 15-minute cap. *No serverless* — EC2 capacity idles 23 hours a day for the batch.
**Consequences:** + pay per farm-night; + a failing pond is isolated per invocation. − two deployment models to operate; − cold-start latency (acceptable for a batch).

### ADR-019 — Metric-driven canary for planner versions; blue-green for the API · *Accepted (W13)*
**Context:** a new planner can pass all tests yet behave worse on real ponds; API releases need zero downtime.
**Decision:** We will release planner versions to a sticky share of ponds and compare the **safety-intervention rate** (REPAIRED/REJECTED) against stable, rolling back automatically; API releases use blue-green.
**Alternatives:** *Big-bang release* — every pond exposed at once. *Canary by request* — the same pond would flip between planners each night, confounding the comparison.
**Consequences:** + bad planners are caught on a few ponds, with data; + the metric is the one the research cares about. − needs enough nights/ponds (minSamples) before a decision; − the safety layer, not the canary, remains the real protection.

## Week 11

### Where the agent sits
```
RemotePlannerClient ──▶ ReActPlanningAgent ──▶ LlmClient (hosted LLM | HeuristicLlm)
      ▲                        │  tools (read-only / what-if): recall_episodes, get_conditions, forecast_do, quote_cost
      │                        └─▶ PlanOutputGuard
ResilientPlanningAgent (bulkhead → breaker → timeout → retry; fallback = local strategy)
      │
PlanNightAerationUseCase ──▶ SafetyChecker (deterministic, final authority) ──▶ plan APPROVED/REPAIRED/REJECTED
      │                                                                              │
      └── events ──▶ EpisodicMemory, DecisionLedger, metrics, farmer alerts           └── ActivatePlanUseCase: autonomy mode gate → saga
```

### ADR-015 — Propose–verify–act: the LLM agent never actuates · *Accepted (W11)*
**Context:** LLM agents are non-deterministic and can hallucinate; a wrong night plan can kill a pond's stock within hours.
**Decision:** We will let the agent only propose a plan through read-only/what-if tools, under a step budget and an output schema guard; every proposal is verified by the deterministic SafetyChecker; any agent failure falls back to the local strategy.
**Alternatives:** *Agent with an actuation tool and prompt-based safety rules* — rejected: prompts are not guarantees. *No agent (rules only)* — safe, but loses cost optimisation from weather, tariffs and pond history (the research question).
**Consequences:** + safety does not depend on model quality; + any model can be swapped behind `LlmClient`. − the agent cannot handle situations the safety rules don't model; − extra latency and cost per plan (bounded by budget, bulkhead and timeout).

### ADR-016 — Autonomy modes for human-in-the-loop rollout · *Accepted (W11)*
**Context:** farmers must trust the system before it controls their aerators; researchers need shadow-mode comparisons.
**Decision:** We will gate activation by `SHADOW` / `SUPERVISED` / `AUTONOMOUS`, configurable per deployment and switchable at runtime; supervised plans require an explicit farmer confirmation, which is recorded.
**Alternatives:** *Always autonomous* — fastest, but no trust-building and no clean baseline. *Always supervised* — fails at 2 a.m. when the farmer is asleep.
**Consequences:** + safe staged rollout (shadow → supervised → autonomous); + clean data for the field trial. − supervised plans can miss activation if the farmer doesn't respond (the pond-node reflex still protects the stock).

### ADR-017 — RAG advisor with orchestrator–worker routing and guardrails · *Accepted (W11)*
**Context:** farmers ask practical questions at night; answers must be correct, local and traceable, and the chat must not leak data or give dangerous chemical doses.
**Decision:** We will answer only from an officer-maintained knowledge base (retrieve → ground → cite), route questions to specialist advisors via a supervisor, and wrap the whole advisor in input/output guardrails; unknown topics are escalated, not invented.
**Alternatives:** *Fine-tuned model* — expensive to update, no citations. *Free-form LLM chat* — hallucination and liability risk.
**Consequences:** + editable knowledge without retraining; + every answer cites a KB entry. − keyword retrieval misses paraphrases (embeddings + pgvector later); − the KB must be maintained.

## Week 10

### Device – edge – cloud
```
ESP32 pond node ──telemetry (QoS0)──▶ Mosquitto on edge box ──▶ EdgeProcessor ──(filtered, buffered)──▶ cloud ingest ──▶ RecordReadingUseCase
      ▲   reflex: DO<2.5 → aerators on                 │  critical DO → cmd (QoS2) within ms
      └──────────────── cmd / schedule ◀───────────────┘
```
Latency- and safety-critical work runs at the edge or on the node; heavy, aggregate and historical work
(planning with weather, analytics, the ledger, billing) runs in the cloud.

### Centralised vs decentralised — the honest verdict for Neerova
| Need | Blockchain? | What we use |
|---|---|---|
| Tamper-evident record of what the system decided and what humans overrode | Not required: one operator (Neerova) writes, many parties read | Hash chain (`DecisionLedger`), publish the head hash periodically |
| Matching, live readings, control | Never — tens of tx/s, seconds of latency | MQTT + PostgreSQL/Redis |
| Export traceability shared by mutually distrusting firms (farm → processor → buyer) | Possibly, later | Revisit if/when an export partner requires it |

### ADR-013 — Hash-chained decision log instead of a blockchain · *Accepted (W10)*
**Context:** after a fish kill, farmers, insurers or extension officers may dispute what the system decided. They need evidence that the log was not edited afterwards.
**Decision:** We will append every plan verdict, activation and manual override to a SHA-256 hash chain and expose `verify()`; the head hash can be published (SMS to the farmer, or a public notice) so later edits are detectable.
**Alternatives:** *Public/permissioned blockchain* — tamper-evidence plus distributed trust, but we have a single writer, rural connectivity, and throughput/latency we don't need; consensus adds cost with no benefit. *Plain append-only table* — no evidence against an insider with DB access.
**Consequences:** + most of a blockchain's audit benefit at near-zero cost; + verification is offline-capable. − a single operator could rewrite the whole chain and re-hash it (mitigated by publishing head hashes); − not suitable if multiple organisations must write.

### ADR-014 — Shared MQTT contract with QoS by message type · *Accepted (W10)*
**Context:** pond nodes, the edge box, the simulator and the cloud are built by different members and must interoperate.
**Decision:** We will use `farm/{farmId}/pond/{pondId}/{telemetry|cmd|state|alert}` topics; telemetry QoS 0, state/alert QoS 1, commands QoS 2 **and** a `commandId` so consumers are idempotent.
**Alternatives:** *HTTP polling from nodes* — battery and data cost, higher latency. *CoAP* — lighter, but fewer brokers/tools on the Pi and AWS.
**Consequences:** + producers and consumers are decoupled; the simulator is a drop-in for real nodes. − a broker to run on every edge box; − QoS 2 is slow on poor links, so we keep commands rare (schedules, not per-minute toggles).

## Week 9

### Latency, throughput, capacity
Adding API instances raises throughput (ponds planned per minute) but not the latency of one plan.
We track p95/p99 (`/metrics`), never only the mean. Caching targets: weather (minutes), species profiles
(static), latest readings (Proxy, refreshed on write). Live readings are **not** cache-aside: they are
written straight into the latest-reading store.

### Request pipeline (secured mode)
```
tracing → JSON body (32 kb limit) → request log → authenticate → rate limit → edge scope → router
   → :farmId/:pondId/:planId guards (403) → controller (DTO validation 400) → application → domain
```

### ADR-010 — Cache-aside with TTL for third-party reference data · *Accepted (W9)*
**Context:** at dusk every pond plans at once; OpenWeatherMap is rate-limited and billed per call; weather changes slowly.
**Decision:** We will cache tonight's weather per farm with cache-aside and a 30-minute TTL, as a decorator over `WeatherPort`, recording hit/miss metrics.
**Alternatives:** *Write-through* — we don't write weather. *No cache* — N calls per farm per night, rate-limit risk. *Cache without TTL* — stale forecasts forever.
**Consequences:** + one call per farm per window; + planning still works if the API fails (weather is optional and the rule stays pessimistic). − up to 30 min staleness; − an in-process cache is per instance (moves to Redis when we scale out).

### ADR-011 — Zero-Trust: OTP + short-lived JWT for people, per-farm API keys for edge boxes · *Accepted (W9)*
**Context:** farmers use cheap Android phones and SMS; edge boxes post readings unattended; a leaked credential must not expose other farms.
**Decision:** We will authenticate every request: phone OTP → 15-minute HS256 JWT for farmers/officers; hashed, farm-scoped API keys for edge boxes (readings only); token-bucket rate limiting per principal; farm-scoped authorisation on every `:farmId`, `:pondId`, `:planId`.
**Alternatives:** *Passwords* — poor fit for farmers, password reuse. *Sessions in Redis* — server state on every request; JWT keeps the API stateless (ADR-009). *Network trust (VPN for edge boxes)* — castle-and-moat; one compromised box sees everything.
**Consequences:** + a stolen edge key can only add readings to one farm; + stateless scale-out. − JWTs cannot be revoked before expiry (hence 15 min + refresh later); − SMS OTP depends on Twilio availability and costs money per login; − the secret must move to Secrets Manager before production.

### ADR-012 — Logs, metrics and traces correlated by traceId · *Accepted (W9)*
**Context:** a bad night (fish loss) must be reconstructable: which plan, which forecast, which alert, how long.
**Decision:** We will emit structured JSON logs with a `traceId`, expose counters and latency percentiles at `/metrics`, and propagate `x-trace-id` across hops. Safety-layer verdicts are metrics (via an observer).
**Alternatives:** *Plain-text logs only* — not queryable. *A full APM agent now* — cost and setup before we have production traffic.
**Consequences:** + incidents can be traced end-to-end; + the safety intervention rate is a live metric. − in-process metrics reset on restart (Prometheus/CloudWatch later); − more fields to keep consistent across modules.

## Week 8

### CAP, refined
P is not optional between the cloud, the edge box and pond nodes on a rural 3G link. During a partition:
- **Approved plans, command log, payments → C** (PostgreSQL). Refuse to approve rather than approve twice.
- **Latest readings → A** (Redis, sharded). Serve a slightly stale value; the sensor-health rule rejects data older than 30 min.
- **The edge box → A for actuation.** It keeps aerating on its last schedule (or the reflex) while partitioned — ADR-008.

### Mini-ATAM (6 steps)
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

### ADR-009 — Stateless scale-out with per-dependency resilience · *Accepted (W8)*
**Context:** dusk is a thundering herd (every pond plans at once); dependencies (LLM API, bKash, SMS) fail independently.
**Decision:** We will keep API instances stateless behind an ALB (ASG 2–8), shard readings by pondId with consistent hashing, and give each external dependency its own bulkhead, timeout and circuit breaker.
**Alternatives:** *Vertical scaling only* — simple, but a ceiling and a single point of failure. *One shared thread pool / no bulkheads* — fewer knobs, but one slow dependency takes everything down. *`hash % N` sharding* — remaps most ponds on every resize.
**Consequences:** + near-linear scale-out; + failures stay contained. − more configuration (limits per dependency) to tune; − shard rebalancing still needs a data move for the ~1/N ponds that change owner.

## Week 6

### Degradation path (cloud → edge → pond node)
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

### ADR-007 — Distributed patterns inside the modular monolith; defer extraction · *Accepted (W6)*
**Context:** we need fault isolation from the cloud planner and bKash, decoupled reactions to plan decisions, and consistency between the cloud plan store and the farm's edge box — usually associated with microservices.
**Decision:** We will adopt an event broker, circuit breakers with retry, a planner fallback and an orchestration saga **in-process**, keeping one deployable. Planning is the first service to extract (ADR-002).
**Alternatives:** *Extract Planning/Alerts/Payments now* — real isolation, but four developers would run Kafka, service discovery and distributed tracing for one pilot farm. *Two-phase commit for activation* — the edge box cannot hold locks over a rural 3G link.
**Consequences:** + resilience and decoupling today; + the same patterns port unchanged when calls cross the network. − in-process broker is not durable (events lost on crash) — acceptable while the plan store is the source of truth; − sagas are eventually consistent, so the UI must show "activating…".

### ADR-008 — Edge-first authority: the edge decides, the cloud advises · *Accepted (W6)*
**Context:** farms lose internet at night; a cloud-only controller would leave ponds unaerated.
**Decision:** We will push every approved schedule to the farm's edge box, which runs it locally; the cloud only proposes and records. If the push fails, the plan is not considered active.
**Alternatives:** *Cloud sends each on/off command live* — simplest, but one outage = fish kill. *Fully autonomous edge with no cloud* — loses weather data, fleet learning and remote support.
**Consequences:** + aeration survives cloud and network outages; + the cloud plan store never claims a plan that isn't running (saga). − edge boxes need their own storage, updates and monitoring; − two places hold schedule state.

## Week 5

### Why these behavioural patterns here
| Pattern | Smell it removes | Quality attribute |
|---|---|---|
| Strategy | `if (mode === "timer") … else if …` in the planner | Maintainability; experiment design (swap baselines) |
| Observer | Use case calling alerts, analytics, feeding directly | Modifiability — new reactions without editing the use case |
| Command | Fire-and-forget relay switching | Auditability, safety (undo a wrong override) |
| Template Method | Each feeding routine re-implementing the DO check | Safety — the guard is fixed in the base class |
| State | Scattered status checks on `AerationPlan` | Reliability — illegal transitions are impossible |

### ADR-006 — Replace conditionals with delegated behaviour · *Accepted (W5)*
**Context:** the planner, plan lifecycle and feeding routines were accumulating mode flags and status checks; the research needs to swap control algorithms without editing the pipeline.
**Decision:** We will use Strategy for control algorithms, State for the plan lifecycle, Observer for reactions to plan decisions, Command for actuation, and Template Method for feeding sessions.
**Alternatives:** *Keep conditionals* — fewer classes now, but every new mode edits tested code. *A generic workflow engine* — powerful, but too heavy for a 4-person team.
**Consequences:** + new strategies/states/observers are new classes; + overrides are undoable and audited. − more classes and indirection; − observers run sequentially in-process (a slow observer delays the response) — addressed by the event broker in Week 6.

## Week 4

### Wrappers and the layering rule
Adapter, Proxy and Decorator all present an interface the callers already depend on (`SensorPort`,
`ReadingRepository`, `AlertChannel`). Swapping a concrete class for its wrapper happens only in
`container.ts`, so no caller changes and the dependency rule never bends.

```
PlanController ──▶ NightAerationFacade ──▶ SensorPort ◀── LegacyProbeAdapter ──▶ LegacyProbeSdk
                         │                                   (Adapter)
                         ├──▶ RecordReadingUseCase ──▶ WaterQualityService ──▶ ReadingRepository ◀── CachingReadingProxy ──▶ InMemoryReadingRepository
                         ├──▶ PlanNightAerationUseCase ──▶ AlertDispatcher ──▶ AlertChannelFactory ──▶ Logging(Retrying(channel))
                         └──▶ buildCostBreakdown (Composite)
```

### ADR-005 — Wrappers preserve the wrapped interface · *Accepted (W4)*
**Context:** we need unit conversion for legacy probes, a latest-reading cache, retries/logging on alerts and a simple entry point for planning — without editing existing callers.
**Decision:** We will use an Adapter where the interface differs (vendor probe), a Proxy for access control/caching (readings), Decorators for stackable cross-cutting behaviour (alert channels) and a Facade as the single entry point for planning.
**Alternatives:** *Edit each service to add caching/retries* — duplicates logic and violates OCP. *Inheritance (`RetryingSmsChannel extends SmsChannel`)* — 2ⁿ subclasses for n behaviours.
**Consequences:** + behaviour is added by wiring, each wrapper is unit-tested alone; + legacy hardware is supported without touching the domain. − more small classes; − wrapper order matters (retry inside logging logs once per alert, not per attempt) and is documented in the container.

## Week 3

### Creational patterns and the quality attributes they serve
| Pattern | Quality attribute |
|---|---|
| Singleton `DatabasePool` | Availability / reliability — never exceed the database's connection limit |
| Factory Method alert channels | Maintainability (OCP) — new channel without touching dispatch logic |
| Abstract Factory species profiles | Safety / correctness — thresholds and feeding always match the species |
| Builder night plans | Reliability — invalid plans cannot be constructed; proposals are immutable |

### ADR-003 — Singleton only for the connection pool; DI-scoped single instances elsewhere · *Accepted (W3)*
**Context:** several collaborators (config, logger, alert dispatcher) need exactly one instance, but a classic Singleton is hidden global state that makes tests order-dependent.
**Decision:** We will use the Singleton pattern only for `DatabasePool`, where a hard external limit (RDS connections) makes "one per process" a correctness rule. Everything else is created once in the composition root and injected.
**Alternatives:** *Singleton everywhere* — convenient, but global mutable state and hidden dependencies. *No Singleton at all, pool injected* — also valid; rejected for the pool because a second pool created by mistake would silently break the connection budget.
**Consequences:** + connection budget guaranteed; + all other objects stay substitutable in tests. − the pool needs a `resetForTests()` escape hatch; − a Singleton is harder to replace when we move to a managed proxy (RDS Proxy), so the pool sits behind `infrastructure/`.

### ADR-004 — Species profile as an Abstract Factory · *Accepted (W3)*
**Context:** shrimp, tilapia and pangasius need different DO limits and feeding rates; three modules used separate hard-coded numbers.
**Decision:** We will obtain oxygen thresholds and the feeding policy from one `SpeciesProfileFactory` per species.
**Alternatives:** *A config table per module* — simple, but nothing keeps the tables consistent. *One big Species class with switch statements* — breaks OCP for each new species.
**Consequences:** + a new species is one factory class; + modules can't disagree. − extra indirection; − values are still expert estimates and must be validated on real ponds.

## Week 2

### Layers (dependencies point downward only)
```
Presentation   http/ (Express routes, controllers, DTOs, middleware)
     ↓
Application    app/ (PlanNightAerationUseCase, RecordReadingUseCase)
     ↓
Domain         monitoring/ ponds/ aeration/ planning/ energy/ feeding/ alerts/ payments/ shared/
     ↓
Infrastructure InMemory*Repository (→ PostgreSQL / Redis later), channel & gateway stand-ins
```
Typical violations the fitness test catches: a service importing `express`, a domain file importing a DTO.

### C4 Level 1 — System context
```mermaid
flowchart LR
  farmer([Fish farmer<br/>Bangla app + SMS]) -->|views plans, receives alerts| N[Neerova system]
  officer([Extension officer / admin]) -->|manages farms, reviews incidents| N
  nodes[[ESP32 pond nodes<br/>DO · temp · pH · current]]:::ext -->|readings over MQTT| N
  N -->|aerator / feeder commands| nodes
  N -->|push| fcm[[Firebase FCM]]:::ext
  N -->|SMS| tw[[Twilio SMS]]:::ext
  N -->|subscription payments| bk[[bKash Tokenized Checkout]]:::ext
  N -->|weather forecast| owm[[OpenWeatherMap]]:::ext
  N -->|plan proposals| llm[[Hosted LLM API]]:::ext
  classDef ext fill:#ddd,stroke:#999,color:#333;
```

### ADR-001 — Layered architecture; dependencies point downward only · *Accepted (W2)*
**Context:** four developers will grow this codebase in parallel; business rules (especially safety rules) must be testable without HTTP or a database.
**Decision:** We will use presentation → application → domain → infrastructure layers, with downward-only dependencies, enforced by `test/layering.test.ts`.
**Alternatives:** *Unstructured Express app* — fastest start, but rules leak into route handlers (fat controllers). *Hexagonal from day one* — cleaner, but more ceremony than a 4-person team needs now.
**Consequences:** + safety logic is framework-free and unit-tested; + the rule is machine-checked. − more files and mapping (DTOs); − every request crosses several layers.

### ADR-002 — Start as a modular monolith · *Accepted (W2)*
**Context:** team of 4, service boundaries still uncertain, a single pilot farm initially.
**Decision:** We will ship one deployable with strict module boundaries (monitoring, planning+safety, feeding, alerts, payments). Migration path: 1 EC2 → 2–3 EC2 behind an ALB → extract **Planning** first (LLM calls, CPU) → Alerts → Payments → Monitoring ingest.
**Alternatives:** *Microservices now* — independent scaling, but distributed transactions and ops cost before we know the seams. *Serverless functions* — cheap at idle, but cold starts at dusk planning time.
**Consequences:** + one build, one deploy, easy debugging; + extraction is cheap because modules only talk through interfaces. − everything scales together; − one bad deploy affects all modules.

## Week 1

### Quality attributes → decisions in the code
| Attribute | Failure story it prevents | Week 1 decision |
|---|---|---|
| **Safety / Reliability** | An agent switches aerators off at 2 a.m. and the fish suffocate | The agent only *proposes*; `SafetyChecker` (plain, deterministic code) verifies against a **pessimistic** forecast (+20 % demand). Stale/implausible sensor data → fail-safe "all aerators on". |
| **Reliability** | Double-charging a farmer on a retried request | `Money` value object (poisha rounding); idempotency key `sub-{farm}-{month}` |
| **Availability** | Farmer's phone is off during a DO crash | CRITICAL alerts go by push **and** SMS (`AlertDispatcher`) |
| **Performance** | Slow planning at dusk | Forecast is O(hours × aerators), in-process, no network |
| **Maintainability** | Every new rule/tariff edits core code | OCP seams: `SafetyRule`, `TariffPolicy`, `PaymentGateway`, `PlanningAgent` |
| **Security** | Leaked keys / PII | Config from environment; no secrets in code (JWT/OTP arrive in Week 9) |
| **Scalability** | One pond per process | Stateless services + repositories behind interfaces (Redis/PostgreSQL later) |

### 4+1 views (Week 1)
- **Logical:** `Pond`, `Aerator`, `WaterReading`, `AerationPlan`, `PlanningAgent`, `SafetyChecker`, `SafetyRule`, `TariffPolicy`, `AlertDispatcher`, `PaymentGateway`.
- **Process:** dusk → `RecordReadingUseCase` (reading stored, critical → alert) → `PlanNightAerationUseCase` (propose → verify → price → notify).
- **Development:** one module per folder under `src/`, each with an interface and its implementations.
- **Physical (target):** ESP32 pond nodes → Raspberry Pi 5 edge box → Node.js API on AWS EC2 behind an ALB, PostgreSQL (RDS Multi-AZ), Redis (ElastiCache).
- **Scenarios (+1):** (1) normal night plan is repaired and approved; (2) DO crash → critical alert, feeding skipped; (3) monthly bKash subscription is idempotent.

### ADR-000 — Polyglot persistence by CAP class · *Accepted (W1)*
**Context:** some data must never be wrong (an approved plan, the actuation command log, payments); other data must always be readable even during a partition (latest sensor readings).
**Decision:** approved plans, command log, payments → **CP** (PostgreSQL). Latest readings → **AP** (Redis). In Week 1 both are in-memory implementations of the same repository interfaces.
**Consequences:** + each store fits its data; + swapping in real stores changes only the composition root. − two stores to operate; − readings may be briefly stale, which the sensor-health rule accounts for.

