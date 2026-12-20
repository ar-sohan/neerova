# Neerova — C4 Model (Levels 1–3, as code)

CSC 4273 · AIUB. Diagrams are Mermaid so they live in version control and render on GitHub.
External systems are grey. Every arrow says **what** and **how**.

## 1. Level 1 — System context
```mermaid
flowchart LR
  farmer([Fish farmer<br/>Bangla app + SMS + voice call]) -->|asks advice, confirms plans, overrides aerators — HTTPS/JSON| N[Neerova]
  officer([Extension officer]) -->|reviews farms, maintains knowledge base — HTTPS| N
  nodes[[ESP32 pond nodes]]:::ext -->|DO · temp · pH telemetry — MQTT QoS0| N
  N -->|aerator schedule / commands — MQTT QoS2| nodes
  N -->|push — FCM| fcm[[Firebase Cloud Messaging]]:::ext
  N -->|SMS / voice — Twilio API| tw[[Twilio]]:::ext
  N -->|subscription charges — bKash Tokenized Checkout| bk[[bKash]]:::ext
  N -->|tonight's weather — REST| owm[[OpenWeatherMap]]:::ext
  N -->|ReAct planning prompts — HTTPS, OpenAI-compatible (W16)| llm[[Hosted LLM API]]:::ext
  officer -->|"Sign in with Google" — OpenID Connect ID token (W16)| goog[[Google Identity]]:::ext
  classDef ext fill:#ddd,stroke:#999,color:#333;
```

## 2. Level 2 — Containers
```mermaid
flowchart TB
  app[Farmer app<br/>React Native, Bangla]:::c
  web[Officer dashboard<br/>React]:::c
  subgraph AWS
    alb[ALB]:::c
    api[Neerova API — modular monolith<br/>Node 22 · TypeScript · Express<br/>EC2 ASG 2–8]:::c
    lam[Nightly planning & alert fan-out<br/>Lambda handlers]:::c
    pg[(PostgreSQL RDS Multi-AZ<br/>plans · command log · payments · ledger — CP)]:::db
    rd[(Redis ElastiCache<br/>latest readings · weather cache — AP)]:::db
  end
  subgraph Farm
    edge[Edge box — Raspberry Pi 5<br/>Node/TS · Mosquitto · SQLite<br/>EdgeProcessor + local planner]:::c
    node1[ESP32 pond node<br/>reflex + timer fallback]:::c
  end
  app -->|HTTPS/JSON, JWT| alb --> api
  web -->|HTTPS/JSON, JWT| alb
  lam -->|in-process Facade| api
  api -->|SQL| pg
  api -->|RESP| rd
  node1 -->|MQTT telemetry| edge
  edge -->|filtered telemetry, HTTPS + API key| api
  api -->|schedule push (saga)| edge
  edge -->|MQTT cmd QoS2| node1
  api -->|HTTPS| ext[[FCM · Twilio · bKash · OWM · LLM]]:::ext
  classDef c fill:#e8f1ff,stroke:#3b6fb6;
  classDef db fill:#fff3d6,stroke:#b7892e;
  classDef ext fill:#ddd,stroke:#999,color:#333;
```
Since Week 15, `pg` and `rd` are real when `DATABASE_URL` / `REDIS_URL` are set (adapters in `src/persistence/`,
started by `docker compose up`); without them the same ports use in-memory implementations. Only
`composition/container.ts` and `composition/infrastructure.ts` know which. PostgreSQL also holds the
transactional `outbox` (W15) and, with pgvector, the advisor's vectors (W16).

## 3. Level 3 — Components of the API container
```mermaid
flowchart TB
  subgraph Presentation["http/ — presentation"]
    ctl[Controllers + DTOs]
    sec[Zero-Trust middleware<br/>authenticate · rate limit · guards]
  end
  subgraph Application["app/ — application"]
    fac[NightAerationFacade]
    pnu[PlanNightAerationUseCase]
    act[ActivatePlanUseCase — Saga + autonomy gate]
    rru[RecordReadingUseCase]
    mou[ManualOverrideUseCase — Command]
  end
  subgraph Planning["planning/ + ai/ — owner: Arif"]
    rpa[ResilientPlanningAgent<br/>bulkhead · breaker · timeout · retry]
    can[CanaryPlanningAgent]
    react[ReActPlanningAgent + tools + memory]
    strat[StrategyPlanningAgent — timer/threshold/cost]
    safe[SafetyChecker + SafetyRules — OCP]
    fc[DoForecaster]
  end
  subgraph Monitoring["monitoring/ + iot/ — owner: Adnan"]
    wq[WaterQualityService]
    proxy[CachingReadingProxy → ShardedReadingRepository]
    ingest[TelemetryIngest]
  end
  subgraph Feeding["feeding/ + species/ + ponds/ — owner: Anurag"]
    feed[FeedingPlanner · FeedingSession]
    spf[SpeciesProfileFactory]
  end
  subgraph Alerts["alerts/ + payments/ + accounts/ — owner: Tanzimul"]
    disp[AlertDispatcher + ChannelFactory + Decorators]
    pay[PaymentService → ResilientPaymentGateway → bKash]
    otp[OtpService + JwtService]
  end
  bus[EventBroker — plan.approved / rejected / activated]
  led[DecisionLedger — hash chain]
  ctl --> fac --> pnu
  ctl --> act
  ctl --> rru --> wq --> proxy
  ingest --> rru
  pnu --> rpa --> can --> react
  rpa -. fallback .-> strat
  pnu --> safe --> fc
  safe --> spf
  feed --> spf
  pnu --> bus
  act --> bus
  bus --> disp
  bus --> led
  sec --> otp
```

## 4. Golden thread — need → decision → pattern → ADR → component
| Quality need | Decision | Pattern(s) | ADR | Component |
|---|---|---|---|---|
| Safety: an AI error never harms stock | Agent proposes, plain code verifies | Strategy, Chain of rules (OCP), Decorator | ADR-015, ADR-006 | `SafetyChecker`, `ReActPlanningAgent` |
| Availability: aeration survives outages | Edge-first authority, fallback tiers | Circuit Breaker, Fallback, Saga, reflex | ADR-007, ADR-008 | `ResilientPlanningAgent`, `ActivatePlanUseCase`, `PondNode` |
| Correct thresholds per species | One family per species | Abstract Factory | ADR-004 | `SpeciesProfileFactory` |
| Reliability of the DB connection budget | One pool per process | Singleton | ADR-003 | `DatabasePool` |
| Performance at dusk | Cache third-party data, shard readings | Cache-aside, Proxy, consistent hashing, bulkhead | ADR-009, ADR-010 | `CachingWeatherProvider`, `CachingReadingProxy`, `ShardedReadingRepository` |
| Security | Zero Trust, farm-scoped credentials | Decorator (middleware), guards | ADR-011 | `security/*`, `OtpService` |
| Auditability | Tamper-evident decisions and overrides | Command, Observer, hash chain | ADR-013 | `DecisionLedger`, `CommandInvoker` |
| Modifiability | Layers + modular monolith | Layered/MVC, Facade, DI composition root | ADR-001, ADR-002, ADR-005 | `http/`, `app/`, `container.ts` |
| Trust and rollout | Autonomy modes, canary by pond | State, Strategy | ADR-016, ADR-019 | `AutonomyMode`, `CanaryRouter` |
