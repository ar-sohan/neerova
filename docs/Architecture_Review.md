# Neerova — Architecture Review (Mini-ATAM, Week 13)

CSC 4273 · AIUB · reviewed against the code at tag `v0.13.0-week13`.

## 1. Method
ATAM in six steps: present the architecture → identify approaches → utility tree → analyse
(sensitivity and trade-off points) → risks and non-risks → present. Evidence comes from the test suite
(126 tests) and the reproducible experiment `npm run compare`.

## 2. Business drivers
- Night-time oxygen crashes kill fish; farmers run aerators by timer and waste electricity.
- Connectivity on farms is poor; most farmers use basic phones and SMS.
- The research question: can an AI agent cut aeration cost **without** ever making the pond less safe?

## 3. Quality-attribute priorities
| Rank | Attribute | Why |
|---|---|---|
| 1 | Safety | a wrong plan can kill a pond's stock in hours |
| 2 | Availability | aeration must continue through cloud/network outages |
| 3 | Cost-efficiency (energy) | the farmer's reason to pay |
| 4 | Security / privacy | farm data and bKash payments |
| 5 | Modifiability | swap planners, species, tariffs, channels |
| 6 | Performance | all ponds planned within 10 min of dusk |

## 4. Quality-attribute scenarios (utility tree leaves)
| ID | Scenario | Response measure | Evidence |
|---|---|---|---|
| S1 | The LLM proposes an unsafe plan | no approved plan has pessimistic DO < species minimum | `SafetyChecker.test`, `ReActPlanningAgent.test` |
| S2 | The probe reports stale data | fail-safe: all aerators all night | `SafetyChecker.test` |
| A1 | Cloud planner down at dusk | plan still produced (local fallback), breaker OPEN fails fast | `ResilientPlanningAgent.test` |
| A2 | Edge box offline when activating | plan compensated to CANCELLED; nothing claims to run | `ActivatePlanSaga.test` |
| A3 | Internet down all night | pond-node reflex + edge buffer; readings flushed on reconnect | `PondNode.test`, `EdgeProcessor.test` |
| P1 | 1,000 ponds at dusk | p99 propose+verify per pond < 5 ms (measured: 0.649 ms) | `PlanningPerformance.test` |
| SEC1 | Stolen edge-box key | can only add readings to one farm | `httpSecurity.test` |
| M1 | New species / channel / tariff | one new class + one wiring line | Abstract Factory, Factory Method, OCP tariffs |

## 5. Architectural approaches → attributes
| Approach | Safety | Availability | Cost | Security | Modifiability |
|---|---|---|---|---|---|
| Propose–verify–act (ADR-015) | ++ | | + | | + |
| Edge-first + reflex tiers (ADR-008, ADR-014) | + | ++ | | | |
| Circuit breaker + fallback + bulkhead (ADR-007, ADR-009) | | ++ | | | |
| Pessimistic forecast + weather (ADR-010) | ++ | | − | | |
| Zero Trust (ADR-011) | | | | ++ | |
| Modular monolith + layers (ADR-001, ADR-002) | | | | | ++ |
| Canary by pond (ADR-019) | + | | | | + |

## 6. Sensitivity points
- **`forecastUncertainty` (1.2)** and the **overcast penalty (1.15)** — directly set how much aeration the safety layer forces.
- **`maxReadingAgeMin` (30)** — too low and the fail-safe "all on" triggers often (cost); too high and stale data is trusted (safety).
- **Agent step budget (8)** — too low and the agent falls back often; too high and LLM cost/latency grow.
- **Edge deadband (0.2 mg/L)** — data cost vs. resolution of the DO curve.

## 7. Trade-offs
| Trade-off | We chose | Measured effect (simulation, `npm run compare`, 22 nights) |
|---|---|---|
| Safety margin vs. energy cost | safety | Timer baseline: 18/22 proposals unsafe at 30 °C, avg 279.38 BDT/night after repair. Cost-minimising: 22/22 unsafe → all repaired, avg 208.09 BDT. |
| Agent autonomy vs. predictability | agent proposes only | ReAct agent: 0/22 unsafe proposals (it checks itself with the what-if tool) but avg 253.47 BDT — **more expensive than "cheap heuristic + safety repair"**. The current stand-in model raises whole blocks of aerators; a real LLM must beat 208 BDT to justify its cost. |
| Consistency vs. availability | CP for plans/payments, AP for readings | stale latest-reading allowed ≤ 30 min |
| Cloud intelligence vs. offline operation | edge-first | edge/node keep aerating with no cloud; cloud adds weather and history |

## 8. Risks and non-risks
**Risks**
- R1 The pond twin (`DoForecaster`) is **not calibrated** on real ponds; every number above is simulated. → shadow-mode field trial (ADR-016) before autonomy.
- R2 The in-process event broker loses events on crash. → durable broker when Alerts is extracted.
- R3 One edge box per farm is a single point of failure. → pond-node reflex covers the stock, not the analytics.
- R4 The agent is costlier than heuristic + repair in simulation. → keep it behind the canary (ADR-019) until it wins on cost.
- R5 JWT secret and API keys are environment variables. → Secrets Manager before production.

**Non-risks**
- Planning latency (p99 0.649 ms per pond).
- Double charging (idempotency keys + resilient gateway).
- An agent switching aerators directly (no actuation tool exists; tested).

## 9. Verdict
The architecture meets its top two attribute goals (safety, availability) by construction and by test.
Cost-efficiency is **not yet demonstrated**: in simulation the safety layer, not the agent, is doing most
of the optimisation. The next milestone is calibrating the twin on real ponds in SHADOW mode and running
the agent as a canary against the cost-minimising baseline.

## 10. Follow-up after the course (Weeks 14–16)
| Risk | Status | How |
|---|---|---|
| R1 uncalibrated pond twin | **Open** | needs a pond and hardware (shadow-mode field trial) |
| R2 events lost on crash | **Closed** | transactional outbox + start-up replay (ADR-022) |
| R3 single edge box | Open | unchanged; pond-node reflex still covers the fish |
| R4 agent costlier than heuristic + repair | **Testable** | real-model adapter with a daily budget (ADR-024); measure as a canary |
| R5 secrets in environment variables | Reduced | `.env` never committed, `.env.example`, host secret stores (ADR-023); a managed secret store remains the production step |
| (new) data lost on restart | **Closed** | PostgreSQL + Redis behind the ports (ADR-021) |
| (new) two API instances do not share reads | Open | asynchronous ports proposed (ADR-021, consequences) |

