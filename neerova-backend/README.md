# Neerova Backend — Week 6 (Distributed & Cloud-Native Patterns)

`v0.6.0-week6` · branch `feature/week-06-distributed-cloud-native`

Builds on Weeks 1–5. Week 6 adds the distributed-systems patterns — **inside the modular monolith**
(ADR-007). They work in-process today and keep working unchanged when calls later cross the network.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 73 tests
npm run demo    # cloud planner up/down + breaker, saga success and compensation, then Weeks 3–5
npm start
```
```bash
curl -X POST localhost:3000/ponds/pond_01/readings -H 'content-type: application/json' -d '{"dissolvedOxygenMgL":7,"temperatureC":30,"ph":7.5}'
curl -X POST localhost:3000/ponds/pond_01/plans -H 'content-type: application/json' -d '{}'
curl -X POST localhost:3000/plans/plan_0001/activate
```

## Lecture → code map (Week 6)
| Topic | Where | What it does in Neerova |
|---|---|---|
| **Event-driven architecture** | `messaging/EventBroker.ts`, `DomainEvents.ts` | Topics `plan.approved`, `plan.rejected`, `plan.activated`. `PlanEventPublisher` (W5 Observer) now publishes through the broker; a failing subscriber is isolated. |
| **Circuit Breaker** | `resilience/CircuitBreaker.ts` | CLOSED → OPEN after N failures → HALF_OPEN trial after the cool-down. Protects the cloud planner (3 failures, 30 s) and bKash (3 failures, 10 s). |
| **Retry + backoff** | `resilience/retry.ts` | Exponential backoff; safe for payments because of idempotency keys. |
| **Design for failure / fallback** | `planning/ResilientPlanningAgent.ts`, `RemotePlannerClient.ts` | Cloud planner first; on failure or open breaker, the local strategy agent (the edge-side planner) proposes. **Either proposal still goes through the safety layer** — degraded never means unverified. |
| **Saga (orchestration)** | `app/Saga.ts`, `app/ActivatePlanUseCase.ts`, `edge/EdgeGateway.ts` | Activate plan → push schedule to the edge box → publish `plan.activated`. Edge offline → the plan is compensated to CANCELLED. `POST /plans/:id/activate`. |
| **API Gateway role** | `http/` | The HTTP layer is our single entry point (routing, validation, error mapping); business logic stays out of it. A real gateway (ALB + API Gateway) arrives with the deployment. |
| **Resilient payments** | `payments/ResilientPaymentGateway.ts` | Decorator: breaker + retry around bKash, same `PaymentGateway` interface. |

## Service boundaries we would extract (not yet — see ADR-007)
| Future service | Why separate | Owns |
|---|---|---|
| Planning (agent + safety) | LLM calls, CPU, the riskiest code | plans, safety findings |
| Alerts | bursty at dawn, third-party SMS/IVR | alert log |
| Payments | PCI-like isolation, bKash credentials | subscriptions, charges |
| Monitoring ingest | high write rate from pond nodes | readings |

## What changed from Week 5
- `PlanningAgent.propose()` may now be async (a remote planner answers over the network).
- Plan state errors are `409 ILLEGAL_TRANSITION` instead of 500.
