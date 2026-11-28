# Neerova Backend — Week 5 (Behavioural Design Patterns)

`v0.5.0-week5` · branch `feature/week-05-behavioural-patterns`

Builds on Weeks 1–4. Week 5 replaces growing conditionals with delegated behaviour.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 61 tests
npm run demo    # compares the three control strategies, then Command undo and a feeding session
NEEROVA_CONTROL_STRATEGY=timer npm start
```
```bash
curl -X POST localhost:3000/ponds/pond_01/aerators -H 'content-type: application/json' -d '{"running":3}'
curl -X POST localhost:3000/actuation/undo
curl localhost:3000/actuation/audit
```

## Lecture → code map (Week 5)
| Pattern | Where | What it does in Neerova |
|---|---|---|
| **Strategy** | `planning/ControlStrategy.ts` | `TimerStrategy` (midnight–dawn, what farmers do today), `ThresholdStrategy` (reactive), `CostMinimisingStrategy` (cheap pre-dawn). `StrategyPlanningAgent` holds one and can `setStrategy()` at runtime; chosen by `NEEROVA_CONTROL_STRATEGY`. These are also the research baselines. |
| **Observer** | `planning/PlanEvents.ts`, `planning/observers/*` | The use case publishes `plan.approved` / `plan.rejected`; `FarmerAlertObserver` alerts, `PlanAnalyticsObserver` tracks how often the safety layer intervened. |
| **Command** | `actuation/Command.ts`, `SwitchAeratorsCommand.ts`, `AeratorController.ts`, `app/ManualOverrideUseCase.ts` | Manual aerator overrides are objects with `execute()`/`undo()`; the invoker keeps history and an audit log. Endpoints: `POST /ponds/:id/aerators`, `POST /actuation/undo`, `GET /actuation/audit`. |
| **Template Method** | `feeding/FeedingSession.ts` (owner: Anurag) | `run()` = check oxygen → amount (hook) → dispense → record. `ScheduledFeedingSession` (fish) and `TrayCheckFeedingSession` (shrimp) override only the amount; neither can skip the oxygen check. |
| **State** | `planning/PlanState.ts` | Plan lifecycle PROPOSED → APPROVED → ACTIVE → COMPLETED, or REJECTED / CANCELLED. Each state class owns its legal transitions; illegal ones throw `IllegalTransitionError`. Replaces Week 1's manual status checks. |

**Strategy vs State:** the *client* picks a control strategy and strategies don't know each other; a plan
*moves itself* between states and each state knows its successors.

## What changed from Week 4
- `PlanNightAerationUseCase` no longer calls `AlertDispatcher`; it publishes events.
- `CostMinimisingPlanner` became `CostMinimisingStrategy` inside `StrategyPlanningAgent`.
- `AerationPlan` delegates to State objects and gained `cancel()`.
