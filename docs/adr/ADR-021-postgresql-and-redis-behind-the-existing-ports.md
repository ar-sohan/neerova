# ADR-021 — PostgreSQL and Redis behind the existing ports, with a commit-before-acknowledge write queue

- **Status:** Accepted
- **Week:** 15
- **Source:** [Week15_ARCHITECTURE.md](../weeks/Week15_ARCHITECTURE.md)
- **Refines:** ADR-000 (polyglot persistence by CAP class)

## Context
Everything lived in memory, so every restart (and every free-tier sleep on Render) forgot plans, readings, the decision ledger and payment records. A restarted bKash stand-in could even charge a farmer twice for the same month. The repository ports (`PlanRepository`, `ReadingRepository`) are **synchronous**, because the domain was designed before a database existed; PostgreSQL and Redis clients are asynchronous.

## Decision
We will keep the synchronous ports and add durable adapters behind them, wired only in the composition root when `DATABASE_URL` / `REDIS_URL` are set:
- **PostgreSQL (CP data):** `PostgresPlanRepository`, `PostgresReadingRepository` (history), `PostgresLedgerStore`, `PostgresPaymentStore`. Each keeps an in-memory working set loaded at start-up and sends its SQL through a `SqlWriteQueue`, which commits everything enqueued in the same tick as **one transaction**. Event publication awaits that commit, so a plan decision is durable **before** the API answers. Payments are written straight through, guarded by a primary key on the idempotency key.
- **Redis (AP data):** latest reading per pond (`SharedLatestReadings`) and a second-level, cluster-wide weather cache (`SharedWeatherCache`). Redis failures are logged and ignored.
- Schema changes are numbered migrations (`src/persistence/migrations.ts`), applied at start-up.
- Ids become `UniqueIdGenerator` ids in durable mode, so a restart never reuses `plan_0001`.

## Alternatives
*Make every port async now*: the clean end state, but it touches about 30 files and most tests at once. We prefer a smaller, reversible step. *An ORM (Prisma, TypeORM)*: more to learn and hides the SQL the course wants us to understand. *Only Redis*: it is not the right home for money and audit data (CP).

## Consequences
+ Plans, readings, ledger and payment records survive restarts; tampering with a stored ledger row is detected on the next start. + No use case, rule or service changed: only adapters and wiring (the DIP payoff). + `npm test` still needs no database; integration tests run when `NEEROVA_TEST_DATABASE_URL` is set. − Reads come from each process's memory, so **two API instances do not yet see each other's new plans**; true horizontal scale needs async ports (next proposed ADR). − A write that fails after a synchronous `save()` (e.g. `confirm`) is retried in the background, not reported to that request.
