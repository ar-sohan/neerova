# Neerova Backend — Week 15 (PostgreSQL, Redis, Transactional Outbox, Docker)

`v0.15.0-week15` · branch `feature/week-15-persistence-outbox-docker`

Closing the gaps II. Neerova stops forgetting everything on restart: plans, reading history, the hash-chained ledger and payment records go to PostgreSQL; the latest readings and the weather cache are shared through Redis; plan events go through a transactional outbox; and the whole stack runs with one Docker command.

## Run it
```bash
# 1. without a database (exactly as before)
cd neerova-backend && npm install && npm test        # integration tests are skipped

# 2. the full stack in Docker (from the repository root)
cp .env.example .env
docker compose up --build                            # API on http://localhost:3000
curl localhost:3000/health                           # "storage": "postgres+redis"

# 3. integration tests against the Docker databases
docker compose up -d postgres redis
cd neerova-backend
NEEROVA_TEST_DATABASE_URL=postgres://neerova:neerova@localhost:5432/neerova \
NEEROVA_TEST_REDIS_URL=redis://localhost:6379 npm test
```
On Windows PowerShell set the variables first: `$env:NEEROVA_TEST_DATABASE_URL="postgres://neerova:neerova@localhost:5432/neerova"`.

## What changed
| Topic | Where |
|---|---|
| **SQL port + PostgreSQL adapter** | `src/persistence/SqlClient.ts`, `src/persistence/postgres/PgSqlClient.ts` (one `pg.Pool`, transactions) |
| **Migrations** | `src/persistence/migrations.ts`: plans, readings, ledger_blocks, payments, outbox |
| **Write queue (one transaction per tick)** | `src/persistence/SqlWriteQueue.ts` |
| **Durable repositories** | `src/persistence/postgres/Postgres{Plan,Reading}Repository.ts`, `PostgresLedgerStore.ts`, `PostgresPaymentStore.ts` |
| **Plan snapshots** | `AerationPlan.toSnapshot()` / `AerationPlan.restore()`, `stateFor()` in `PlanState.ts` |
| **Ledger restore** | `HashChain` accepts stored blocks and reports new ones (`onAppend`) |
| **Durable idempotency** | `src/payments/IdempotentPaymentGateway.ts` |
| **Transactional outbox** | `src/messaging/Outbox.ts`, `src/persistence/postgres/PostgresOutboxStore.ts` |
| **Redis** | `src/persistence/KeyValueStore.ts`, `src/persistence/redis/RedisKeyValueStore.ts`, `SharedLatestReadings.ts`, `src/weather/SharedWeatherCache.ts` |
| **Unique ids** | `src/shared/UniqueIdGenerator.ts` |
| **Async composition + graceful shutdown** | `src/composition/infrastructure.ts`, `buildContainerAsync()`, `src/main.ts` |
| **Containers** | `neerova-backend/Dockerfile`, `docker-compose.yml`, `deploy/mosquitto/mosquitto.conf`, `.env.example` |
| **CI** | `.github/workflows/ci.yml`: new `integration` job with PostgreSQL + Redis services, and a `docker` job |
| **Tests** | `test/Persistence.test.ts` (12, no database), `test/Postgres.integration.test.ts` (8), `test/Redis.integration.test.ts` (1) |
| **Decisions** | [ADR-021](../docs/adr/ADR-021-postgresql-and-redis-behind-the-existing-ports.md), [ADR-022](../docs/adr/ADR-022-transactional-outbox-for-plan-events.md), [ADR-023](../docs/adr/ADR-023-containers-for-the-api-and-its-dependencies-secrets-in-the-environment.md) |
