# Neerova Backend — Week 3 (Creational Design Patterns)

`v0.3.0-week3` · branch `feature/week-03-creational-patterns`

Builds on Weeks 1–2. Week 3 separates **creating** objects from **using** them. Each team member owns one
creational pattern, exactly as planned in the case study.

## Run it
```bash
cd neerova-backend
npm install
npm test       # 38 tests
npm run demo   # prints each creational pattern, then the night-plan scenario
npm start
```

## Lecture → code map (Week 3)
| Pattern | Owner | Where | What it does in Neerova |
|---|---|---|---|
| **Singleton** | Adnan Akib | `infrastructure/DatabasePool.ts` | One connection pool per process: private constructor, static `getInstance()`. 6 repositories × 20 connections would break the RDS t3.micro limit of ~100; one shared pool of 20 cannot. `resetForTests()` exists because Singletons are global state. |
| **Factory Method** | Md. Tanzimul Islam | `alerts/AlertChannelFactory.ts` (+ new `VoiceCallChannel`) | Channels are created by kind (`push`/`sms`/`voice`). Adding the voice call needed one class + one `case`; `AlertDispatcher` only changed to ask the factory. |
| **Abstract Factory** | Anurag Sarkar | `species/SpeciesProfileFactory.ts` | Tilapia / Pangasius / Shrimp factories create a matching **family**: oxygen thresholds + feeding policy. Used by `FeedingPlanner`, `WaterQualityService` and `MinForecastDoRule`, so the three can never disagree about a species. |
| **Builder** | Md Arif Shahriar | `planning/AerationPlanBuilder.ts` | Fluent `forPond().startingAt().forHours().aerateLastHours().because().build()`; `build()` validates and returns a frozen proposal. `CostMinimisingPlanner` now builds its proposal with it. |

### Decision flowchart applied
- Exactly one instance needed for a hard resource limit? → **Singleton** (`DatabasePool`) — and only there (ADR-003).
- One product chosen by kind? → **Factory Method** (alert channel).
- A family of related products that must match? → **Abstract Factory** (species profile).
- Many optional parts, multi-step construction? → **Builder** (night plan).

## What changed from Week 2
- `AlertDispatcher` takes an `AlertChannelFactory`; CRITICAL alerts now go to push + SMS + **voice call**.
- Oxygen thresholds are **per species** (shrimp 4.0, tilapia 3.0, pangasius 2.5 mg/L) instead of one global number.
- `FeedingPlanner` reads its feed rate and sessions from the species profile.
