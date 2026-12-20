# Neerova — Architecture (Week 15)

## Storage by CAP class (ADR-000, now real)
| Data | Class | Store | Adapter |
|---|---|---|---|
| Plans and their lifecycle | CP | PostgreSQL `plans` | `PostgresPlanRepository` |
| Decision ledger | CP | PostgreSQL `ledger_blocks` (append-only) | `PostgresLedgerStore` |
| Subscription payments | CP | PostgreSQL `payments` (PK = idempotency key) | `PostgresPaymentStore` + `IdempotentPaymentGateway` |
| Plan events | CP | PostgreSQL `outbox` | `PostgresOutboxStore` + `OutboxEventBroker` |
| Reading history | CP-ish (append-only) | PostgreSQL `readings` | `PostgresReadingRepository` |
| Latest reading per pond | AP | Redis `neerova:reading:latest:<pond>` (TTL) | `SharedLatestReadings` |
| Tonight's weather per farm | AP | Redis `neerova:weather:<farm>` (TTL) | `SharedWeatherCache` |

## How a plan decision becomes durable
```
PlanNightAerationUseCase
  plans.save(plan) ───────────▶ memory  +  queue.enqueue(UPSERT plans)       ┐ same tick
  events.publish(plan.approved) ▶ outbox.add(INSERT outbox) ─────────────────┘
                                  outbox.commit() = queue.flush()
                                     └─ BEGIN; UPSERT plans; INSERT outbox; COMMIT
                                  deliver to subscribers (ledger, alerts, metrics, canary)
                                     └─ ledger.record → INSERT ledger_blocks (next batch)
                                  outbox.markDispatched → UPDATE outbox (next batch)
HTTP 201 "APPROVED"   ◀── only after the COMMIT above
```
If PostgreSQL refuses the batch, `flush()` rejects, the use case fails, the client gets an error, and the batch stays at the head of the queue to be retried. If the process dies after COMMIT but before delivery, the next start replays the outbox.

## Start-up sequence (`buildContainerAsync`)
1. `connectInfrastructure`: connect PostgreSQL (one pool), run migrations, create the two write queues (plans; readings), load plans and the ledger chain; connect Redis.
2. `buildContainer`: the same synchronous object graph as Weeks 1–14, receiving the durable adapters.
3. Hydrate the in-memory reading store from PostgreSQL history and Redis latest values.
4. Replay any outbox events left undispatched.
5. Listen. On SIGTERM: stop accepting requests, flush both queues, close the pool and Redis.

## Deployment view
```
docker compose up
 ├─ api        (neerova-backend/Dockerfile, node:22-alpine, user "node", /health check)
 ├─ postgres   (16-alpine, volume pgdata)
 ├─ redis      (7-alpine, append-only file, volume redisdata)
 └─ mosquitto  (profile "edge", for the hardware pilot; ADR-014 topics)
```

## Known limitation (honest)
Reads are served from each process's memory. One API instance plus PostgreSQL is correct and durable; **two** instances would not see each other's new plans until restart. Making the ports asynchronous so every read can go to the database is the next proposed decision; the adapters written this week are already the place where that change would happen.
