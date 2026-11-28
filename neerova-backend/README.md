# Neerova Backend — Week 8 (NFAs & Scalability)

`v0.8.0-week8` · branch `feature/week-08-nfa-scalability` · (Week 7 = mid-term, no code)

Builds on Weeks 1–6. Systems break on non-functional attributes, not missing features. Week 8 makes
Neerova's scaling and partial-failure behaviour explicit, measurable and tested.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 80 tests, incl. a latency fitness test for 1,000 ponds
npm run demo    # shard spread, load balancers, bulkhead, then Weeks 3–6
NEEROVA_READING_SHARDS=a,b,c,d npm start
```

## Lecture → code map (Week 8)
| Topic | Where | Neerova use |
|---|---|---|
| **Horizontal scaling** | stateless API + `composition/` | No session or plan state lives in a process; ASG min 2 / max 8 behind an ALB is a configuration change. |
| **Sharding + consistent hashing** | `scaling/ConsistentHashRing.ts`, `ShardedReadingRepository.ts` | Readings (highest-volume data) are partitioned by `pondId`. Adding a 4th shard moves ~25 % of ponds instead of ~75 % with `hash % N` (tested). |
| **Load balancing** | `scaling/LoadBalancer.ts` | Round robin for REST; least-connections for long-lived edge-box streams; unhealthy instances skipped. |
| **Bulkhead** | `resilience/Bulkhead.ts` | Separate compartments: cloud planner (10), bKash (8). At dusk a slow LLM can't starve payments or health checks. |
| **Timeout** | `resilience/timeout.ts` | Cloud planner 3 s, bKash 2 s. A plan that arrives after dawn is worthless. |
| **Resilience stack** | `ResilientPlanningAgent`, `ResilientPaymentGateway` | bulkhead → circuit breaker → timeout → retry → dependency, with fallback to the local planner. |
| **NFA fitness test** | `test/PlanningPerformance.test.ts` | p99 propose+verify per pond < 5 ms for 1,000 ponds. |
| **CAP refined, ATAM** | `ARCHITECTURE.md` | Mini-ATAM below. |

## Quality-attribute targets
| Attribute | Target |
|---|---|
| Safety | 0 hours with forecast-unsafe DO in an approved plan (fault-injection suite, Week 10+) |
| Availability | 99.9 % for the API; aeration continues during any cloud outage (edge-first) |
| Performance | all ponds planned within 10 min of dusk; p99 API < 300 ms; critical alert < 30 s |
| Scalability | 5,000 ponds / 1 reading per pond per minute ≈ 83 writes/s sustained |
