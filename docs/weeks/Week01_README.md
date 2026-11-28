# Neerova Backend — Week 1 (Architecture Foundations: SOLID + Quality Attributes)

`v0.1.0-week1` · branch `feature/week-01-solid-foundations`

Neerova is a safety-verified agentic system for **pond aeration and feeding**. At dusk a Planning Agent
*proposes* a cheap night aeration plan; a deterministic **safety layer** checks it against a pessimistic
dissolved-oxygen (DO) forecast and approves, repairs or rejects it; then the farmer is told the plan and
its electricity cost. This repository grows one lecture at a time, like the course's UniRide project.

> **Week 1 deliverable:** a runnable, tested domain core where every SOLID principle is visible, organised
> into modules that map to the quality attributes from the lecture. No database or HTTP yet — storage is
> in-memory behind interfaces (deliberate; see DIP).

## Quick start
```bash
cd neerova-backend
npm install
npm test      # compile + 23 tests (node:test)
npm start     # three demo scenarios: plan the night, critical reading, bKash subscription
```
Requires Node.js 20+.

## Module structure (SRP at architecture scale)
```
src/
  shared/       Money, Clock, Logger, IdGenerator, config
  monitoring/   WaterReading, ReadingValidator, ReadingRepository (ISP), WaterQualityService   — Adnan
  ponds/        Pond, PondRepository                                                            — Anurag
  aeration/     Aerator hierarchy (LSP) + PowerMetered
  planning/     PlanningAgent, DoForecaster, SafetyRule (OCP), SafetyChecker, AerationPlan     — Arif
  energy/       TariffPolicy (OCP): FlatTariff, TimeOfUseTariff
  feeding/      FeedScheduler / FeedDispenser / FeedReporter (ISP), FeedingPlanner, AutoFeeder — Anurag
  alerts/       AlertChannel, Push/Sms, AlertDispatcher                                         — Tanzimul
  payments/     PaymentGateway (DIP), bKash / Nagad, PaymentService                             — Tanzimul
  app/          PlanNightAerationUseCase, RecordReadingUseCase
  main.ts       composition root — the only place that names concrete classes
```

## Lecture → code map
| Week 1 topic | Where to see it |
|---|---|
| **S** — Single Responsibility | `WaterReading` (data) vs `ReadingValidator` (plausibility) vs `WaterQualityService` (classification) vs `AlertDispatcher` (who gets told) |
| **O** — Open/Closed | `planning/SafetyRule.ts` + `rules.ts` — `SafetyChecker` never changes when a rule is added; `energy/TariffPolicy.ts` (Flat → Time-of-use) |
| **L** — Liskov Substitution | `aeration/Aerator.ts` — paddlewheel, diffused-air and solar aerators are interchangeable; the solar unit has no current clamp, so it does **not** implement `PowerMetered` instead of throwing |
| **I** — Interface Segregation | `ReadingReader`/`ReadingWriter`, `PlanReader`/`PlanWriter`, and feeding roles `FeedScheduler`/`FeedDispenser`/`FeedReporter` |
| **D** — Dependency Inversion | `PaymentGateway`, `PlanningAgent`, `TariffPolicy`, `AlertChannel`, repositories — all injected through constructors; `main.ts` wires them |
| Quality attributes | `ARCHITECTURE.md` — reliability (Money, idempotency keys, fail-safe rule), safety, performance, availability, security, maintainability |
| 4+1 views, CAP | `ARCHITECTURE.md` (ADR-000 polyglot persistence) |

## The central scenario: propose → verify → act
1. `CostMinimisingPlanner` proposes: run half the aerators only in the 4 hours before dawn (cheap).
2. `SafetyChecker` runs the rules: capacity → sensor health → pessimistic DO forecast ≥ 3 mg/L every hour.
   The DO rule *repairs* the plan by switching on aerators just before the first predicted violation.
3. Approved → priced by the tariff → farmer notified (push). No safe plan → REJECTED → CRITICAL alert by
   push **and** SMS: "run all aerators now, stop feeding".

## Team ownership (from the case study)
| Member | Module | Principle | Pattern (later weeks) |
|---|---|---|---|
| 23-50159-1 Md Arif Shahriar | planning + safety | OCP (`SafetyRule`) | Builder (`AerationPlanBuilder`, W3) |
| 23-53147-3 Md. Tanzimul Islam | alerts, accounts, bKash | DIP (`PaymentGateway`) | Factory Method (alert channels, W3) |
| 23-53177-3 Adnan Akib | water-quality monitoring | SRP (readings) | Singleton (`DatabasePool`, W3) |
| 23-55049-3 Anurag Sarkar | feeding + farm management | ISP (feeding roles) | Abstract Factory (species profiles, W3) |

## Roadmap
| Week | Adds |
|---|---|
| 2 | Layered architecture + Express MVC API, composition root `container.ts`, C4 L1 |
| 3–5 | Creational, structural and behavioural GoF patterns |
| 6 | Event broker, circuit breaker, activation saga |
| 8–9 | Scaling, resilience, caching, Zero-Trust, observability |
| 10 | MQTT topics, edge processing + reflex, hash-chained decision log |
| 11 | Agentic AI: tools, memory, RAG advisor, guardrails |
| 12–13 | C4 L1–L3, ADR log, architecture review, serverless + canary |
