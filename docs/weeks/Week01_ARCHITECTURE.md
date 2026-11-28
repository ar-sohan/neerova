# Neerova — Architecture (Week 1)

## Quality attributes → decisions in the code
| Attribute | Failure story it prevents | Week 1 decision |
|---|---|---|
| **Safety / Reliability** | An agent switches aerators off at 2 a.m. and the fish suffocate | The agent only *proposes*; `SafetyChecker` (plain, deterministic code) verifies against a **pessimistic** forecast (+20 % demand). Stale/implausible sensor data → fail-safe "all aerators on". |
| **Reliability** | Double-charging a farmer on a retried request | `Money` value object (poisha rounding); idempotency key `sub-{farm}-{month}` |
| **Availability** | Farmer's phone is off during a DO crash | CRITICAL alerts go by push **and** SMS (`AlertDispatcher`) |
| **Performance** | Slow planning at dusk | Forecast is O(hours × aerators), in-process, no network |
| **Maintainability** | Every new rule/tariff edits core code | OCP seams: `SafetyRule`, `TariffPolicy`, `PaymentGateway`, `PlanningAgent` |
| **Security** | Leaked keys / PII | Config from environment; no secrets in code (JWT/OTP arrive in Week 9) |
| **Scalability** | One pond per process | Stateless services + repositories behind interfaces (Redis/PostgreSQL later) |

## 4+1 views (Week 1)
- **Logical:** `Pond`, `Aerator`, `WaterReading`, `AerationPlan`, `PlanningAgent`, `SafetyChecker`, `SafetyRule`, `TariffPolicy`, `AlertDispatcher`, `PaymentGateway`.
- **Process:** dusk → `RecordReadingUseCase` (reading stored, critical → alert) → `PlanNightAerationUseCase` (propose → verify → price → notify).
- **Development:** one module per folder under `src/`, each with an interface and its implementations.
- **Physical (target):** ESP32 pond nodes → Raspberry Pi 5 edge box → Node.js API on AWS EC2 behind an ALB, PostgreSQL (RDS Multi-AZ), Redis (ElastiCache).
- **Scenarios (+1):** (1) normal night plan is repaired and approved; (2) DO crash → critical alert, feeding skipped; (3) monthly bKash subscription is idempotent.

## ADR-000 — Polyglot persistence by CAP class · *Accepted (W1)*
**Context:** some data must never be wrong (an approved plan, the actuation command log, payments); other data must always be readable even during a partition (latest sensor readings).
**Decision:** approved plans, command log, payments → **CP** (PostgreSQL). Latest readings → **AP** (Redis). In Week 1 both are in-memory implementations of the same repository interfaces.
**Consequences:** + each store fits its data; + swapping in real stores changes only the composition root. − two stores to operate; − readings may be briefly stale, which the sensor-health rule accounts for.
