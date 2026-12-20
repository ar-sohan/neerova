import { TransactionalSql } from "./SqlClient";
// SCHEMA MIGRATIONS (Week 15). The database schema is code: numbered, reviewed, and applied in order.
// `schema_migrations` remembers which ones already ran, so `migrate()` is safe to call on every start.
// Never edit a migration that has shipped; add a new one (the same rule as for ADRs).
export interface Migration { id: string; sql: string; }

export const migrations: Migration[] = [
  { id: "001_plans", sql: `
    CREATE TABLE IF NOT EXISTS plans (
      id            TEXT PRIMARY KEY,
      pond_id       TEXT NOT NULL,
      proposed_by   TEXT NOT NULL,
      status        TEXT NOT NULL,
      slots         JSONB NOT NULL,
      energy_kwh    DOUBLE PRECISION NOT NULL DEFAULT 0,
      cost_amount   NUMERIC(12,2),
      cost_currency TEXT,
      notes         JSONB NOT NULL DEFAULT '[]',
      confirmed_by  TEXT,
      created_at    TIMESTAMPTZ NOT NULL,
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS plans_by_pond ON plans (pond_id, created_at DESC);` },
  { id: "002_readings", sql: `
    CREATE TABLE IF NOT EXISTS readings (
      id            BIGSERIAL PRIMARY KEY,
      pond_id       TEXT NOT NULL,
      sensor_id     TEXT NOT NULL,
      do_mg_l       DOUBLE PRECISION NOT NULL,
      temperature_c DOUBLE PRECISION NOT NULL,
      ph            DOUBLE PRECISION NOT NULL,
      taken_at      TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS readings_by_pond_time ON readings (pond_id, taken_at DESC);` },
  { id: "003_ledger", sql: `
    CREATE TABLE IF NOT EXISTS ledger_blocks (
      idx       INTEGER PRIMARY KEY,
      ts        BIGINT NOT NULL,
      data      TEXT NOT NULL,
      prev_hash TEXT NOT NULL,
      hash      TEXT NOT NULL UNIQUE
    );` },
  { id: "004_payments", sql: `
    CREATE TABLE IF NOT EXISTS payments (
      idempotency_key TEXT PRIMARY KEY,
      gateway         TEXT NOT NULL,
      amount          NUMERIC(12,2) NOT NULL,
      currency        TEXT NOT NULL,
      success         BOOLEAN NOT NULL,
      reference       TEXT NOT NULL,
      message         TEXT,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
    );` },
  { id: "005_outbox", sql: `
    CREATE TABLE IF NOT EXISTS outbox (
      id            TEXT PRIMARY KEY,
      topic         TEXT NOT NULL,
      payload       JSONB NOT NULL,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      dispatched_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS outbox_pending ON outbox (created_at) WHERE dispatched_at IS NULL;` },
];

/** Applies every migration that has not run yet, each in its own transaction. Returns the ids applied now. */
export async function migrate(db: TransactionalSql, list: Migration[] = migrations): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const done = new Set((await db.query<{ id: string }>("SELECT id FROM schema_migrations")).rows.map((r) => r.id));
  const applied: string[] = [];
  for (const m of list) {
    if (done.has(m.id)) continue;
    await db.transaction(async (tx) => {
      await tx.query(m.sql);
      await tx.query("INSERT INTO schema_migrations (id) VALUES ($1)", [m.id]);
    });
    applied.push(m.id);
  }
  return applied;
}
