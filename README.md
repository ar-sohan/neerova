# Neerova

**Neerova: A Safety-Verified Agentic AI Architecture for Autonomous Pond Aeration and Feeding with IoT and Edge–Cloud Computing**

CSC 4273 — Software Architecture & Design Patterns (AIUB), Summer 2025-26. *Neerova* comes from নীর (water).

At dusk a planning agent **proposes** a cheap night aeration plan for each pond; a deterministic **safety
layer** checks it against a pessimistic dissolved-oxygen forecast and approves, repairs or rejects it; the
farm's **edge box** runs the approved schedule, and each **pond node** keeps a local reflex if everything
else fails. Farmers get the plan, its electricity cost and any alerts by push, SMS or voice call, in Bangla.

## Team
| ID | Member | Owns | Principle | Pattern |
|---|---|---|---|---|
| 23-50159-1 | Md Arif Shahriar | planning agent + safety checker | OCP (`SafetyRule`) | Builder (`AerationPlanBuilder`) |
| 23-53147-3 | Md. Tanzimul Islam | alerts, accounts, bKash | DIP (`PaymentGateway`) | Factory Method (alert channels) |
| 23-53177-3 | Adnan Akib | water-quality monitoring | SRP (readings) | Singleton (`DatabasePool`) |
| 23-55049-3 | Anurag Sarkar | feeding + farm management | ISP (feeding roles) | Abstract Factory (species profiles) |

## Quick start
```bash
cd neerova-backend
npm install
npm test          # 196 tests (10 need PostgreSQL/Redis/pgvector and are skipped without them)
npm run demo      # walks through every week's patterns, newest first
npm run compare   # simulated comparison of the planners (used in the architecture review)
npm start         # API on http://localhost:3000
```
Requires Node.js 20+. No database needed: storage is in-memory behind repository interfaces.
With Docker, `cp .env.example .env && docker compose up --build` runs the API with PostgreSQL and Redis (Week 15).

## API (v0.16)
| Method | Path | Purpose |
|---|---|---|
| GET | `/health`, `/metrics`, `/metrics/prometheus` | health and storage mode; counters, p50/p95/p99, breaker state, safety intervention rate, write queues; Prometheus format (W16) |
| POST | `/auth/otp/request`, `/auth/otp/verify` | phone OTP → 15-min JWT (when `NEEROVA_SECURITY=on`) |
| POST | `/auth/google` | extension officers: Google ID token → 15-min JWT (W16, when `NEEROVA_GOOGLE_CLIENT_ID` is set) |
| GET | `/farms/:farmId/ponds`, `/ponds/:pondId`, `/ponds/:pondId/feeding/ration` | farm data, species-aware feed ration |
| POST/GET | `/ponds/:pondId/readings`, `/ponds/:pondId/readings/latest` | water readings (edge boxes use an API key) |
| POST | `/ponds/:pondId/plans` | plan tonight: agent → safety layer → priced plan (`{"freshReading":true}` probes first) |
| GET | `/plans/:planId`, `/plans/:planId/cost-breakdown` | plan and its Composite cost tree |
| POST | `/plans/:planId/confirm`, `/plans/:planId/activate` | farmer confirmation (SUPERVISED) and activation saga |
| GET/POST | `/ponds/:pondId/aerators`, `/ponds/:pondId/aerators/undo`, `/ponds/:pondId/aerators/audit` | manual override as undoable commands (a warning comes back if it cuts aeration at low oxygen) |
| POST/GET | `/actuation/undo`, `/actuation/audit` | officers only: undo and audit across every farm |
| GET | `/ledger/verify`, `/ponds/:pondId/decisions` | hash-chained decision log |
| POST | `/advisor` · GET `/agent/trace` | RAG farmer advisor; last ReAct planning transcript |
| GET/POST | `/deploy/canary` | canary share for a new planner version |

## Repository layout
```
neerova-backend/   TypeScript + Express modular monolith (src/, test/, README.md, ARCHITECTURE.md)
docs/weeks/        WeekNN_README.md + WeekNN_ARCHITECTURE.md — what each week added and why
docs/adr/          one file per Architecture Decision Record (ADR-000 … ADR-028)
.github/workflows/ CI: build, test, compare and audit on every push; integration tests with PostgreSQL + Redis; Docker build
docker-compose.yml API + PostgreSQL + Redis (+ Mosquitto with --profile edge)
deploy/            container configuration (Mosquitto)
.env.example       every environment variable, with safe example values
docs/ADR_Log.md    ADR index with statuses
docs/C4_Model.md   C4 Levels 1–3 (Mermaid) + golden thread
docs/Architecture_Review.md        mini-ATAM review with measured trade-offs
docs/Final_Presentation_Outline.md
```

## Weekly build log
Each week is developed on a feature branch, merged into `main` with a merge commit (`--no-ff`), and tagged.
`git checkout v0.5.0-week5` shows the project exactly as it was at the end of Week 5.
Week 7 was the mid-term (no code).

| Week | Topic | Branch | Tag | Notes |
|---|---|---|---|---|
| 1 | Architecture foundations: SOLID + quality attributes | `feature/week-01-solid-foundations` | `v0.1.0-week1` | [README](docs/weeks/Week01_README.md) · [Architecture](docs/weeks/Week01_ARCHITECTURE.md) |
| 2 | Foundational styles: layered + MVC, composition root, C4 L1 | `feature/week-02-layered-mvc` | `v0.2.0-week2` | [README](docs/weeks/Week02_README.md) · [Architecture](docs/weeks/Week02_ARCHITECTURE.md) |
| 3 | Creational patterns: Singleton pool, Factory Method channels, Abstract Factory species, Builder plans | `feature/week-03-creational-patterns` | `v0.3.0-week3` | [README](docs/weeks/Week03_README.md) · [Architecture](docs/weeks/Week03_ARCHITECTURE.md) |
| 4 | Structural patterns: probe Adapter, planning Facade, reading Proxy, channel Decorators, cost Composite | `feature/week-04-structural-patterns` | `v0.4.0-week4` | [README](docs/weeks/Week04_README.md) · [Architecture](docs/weeks/Week04_ARCHITECTURE.md) |
| 5 | Behavioural patterns: control Strategy, plan Observer, actuation Command, feeding Template Method, plan State | `feature/week-05-behavioural-patterns` | `v0.5.0-week5` | [README](docs/weeks/Week05_README.md) · [Architecture](docs/weeks/Week05_ARCHITECTURE.md) |
| 6 | Distributed & cloud-native: event broker, circuit breaker + retry, planner fallback, activation saga | `feature/week-06-distributed-cloud-native` | `v0.6.0-week6` | [README](docs/weeks/Week06_README.md) · [Architecture](docs/weeks/Week06_ARCHITECTURE.md) |
| 8 | NFAs & scalability: bulkhead, timeout, consistent-hash sharding, load balancing, mini-ATAM | `feature/week-08-nfa-scalability` | `v0.8.0-week8` | [README](docs/weeks/Week08_README.md) · [Architecture](docs/weeks/Week08_ARCHITECTURE.md) |
| 9 | Performance, security & ADRs: cache-aside weather, OTP + JWT, edge API keys, rate limiting, observability | `feature/week-09-performance-security` | `v0.9.0-week9` | [README](docs/weeks/Week09_README.md) · [Architecture](docs/weeks/Week09_ARCHITECTURE.md) |
| 10 | Decentralised & IoT: MQTT topics, pond-node reflex, edge filtering/buffering, hash-chained decision ledger | `feature/week-10-iot-decentralised` | `v0.10.0-week10` | [README](docs/weeks/Week10_README.md) · [Architecture](docs/weeks/Week10_ARCHITECTURE.md) |
| 11 | Agentic AI: ReAct planning agent with tools, memory, step budget and guardrails; autonomy modes; RAG advisor | `feature/week-11-agentic-ai` | `v0.11.0-week11` | [README](docs/weeks/Week11_README.md) · [Architecture](docs/weeks/Week11_ARCHITECTURE.md) |
| 12–13 | Documentation & review: C4 L1–L3, ADR log, mini-ATAM, serverless handlers, canary by pond | `feature/week-12-13-review-deployment` | `v0.13.0-week13` | [README](docs/weeks/Week13_README.md) · [Architecture](docs/weeks/Week13_ARCHITECTURE.md) |
| 14 | Closing the gaps I: CI on every push, circuit breaker and retry rewritten in our own style | `feature/week-14-ci-own-resilience` | `v0.14.0-week14` | [README](docs/weeks/Week14_README.md) · [Architecture](docs/weeks/Week14_ARCHITECTURE.md) |
| 15 | Closing the gaps II: PostgreSQL + Redis adapters, transactional outbox, unique ids, Docker Compose stack, CI integration job | `feature/week-15-persistence-outbox-docker` | `v0.15.0-week15` | [README](docs/weeks/Week15_README.md) · [Architecture](docs/weeks/Week15_ARCHITECTURE.md) |
| 16 | Closing the gaps III: real LLM adapter + budget, embedding retrieval (pgvector), Google sign-in for officers, OpenWeatherMap + Twilio adapters, Prometheus metrics | `feature/week-16-ai-identity-integrations` | `v0.16.0-week16` | [README](docs/weeks/Week16_README.md) · [Architecture](docs/weeks/Week16_ARCHITECTURE.md) |
| fix | Review hardening: role checks on farm-wide routes, safe defaults (SUPERVISED, blank settings, no placeholder secret), future readings refused, override warnings, OTP abuse limits, local-only compose ports ([ADR-028](docs/adr/ADR-028-review-hardening-roles-safe-defaults-trusted-readings.md)) | `bugfix/review-hardening` | `v0.16.1` | — |
