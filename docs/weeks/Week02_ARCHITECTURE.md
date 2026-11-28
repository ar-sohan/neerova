# Neerova — Architecture (Week 2)

## Layers (dependencies point downward only)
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

## C4 Level 1 — System context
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

## ADR-001 — Layered architecture; dependencies point downward only · *Accepted (W2)*
**Context:** four developers will grow this codebase in parallel; business rules (especially safety rules) must be testable without HTTP or a database.
**Decision:** We will use presentation → application → domain → infrastructure layers, with downward-only dependencies, enforced by `test/layering.test.ts`.
**Alternatives:** *Unstructured Express app* — fastest start, but rules leak into route handlers (fat controllers). *Hexagonal from day one* — cleaner, but more ceremony than a 4-person team needs now.
**Consequences:** + safety logic is framework-free and unit-tested; + the rule is machine-checked. − more files and mapping (DTOs); − every request crosses several layers.

## ADR-002 — Start as a modular monolith · *Accepted (W2)*
**Context:** team of 4, service boundaries still uncertain, a single pilot farm initially.
**Decision:** We will ship one deployable with strict module boundaries (monitoring, planning+safety, feeding, alerts, payments). Migration path: 1 EC2 → 2–3 EC2 behind an ALB → extract **Planning** first (LLM calls, CPU) → Alerts → Payments → Monitoring ingest.
**Alternatives:** *Microservices now* — independent scaling, but distributed transactions and ops cost before we know the seams. *Serverless functions* — cheap at idle, but cold starts at dusk planning time.
**Consequences:** + one build, one deploy, easy debugging; + extraction is cheap because modules only talk through interfaces. − everything scales together; − one bad deploy affects all modules.
