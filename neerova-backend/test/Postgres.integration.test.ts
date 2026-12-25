import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { PgSqlClient } from "../src/persistence/postgres/PgSqlClient";
import { migrate, migrations } from "../src/persistence/migrations";
import { buildContainerAsync, Container } from "../src/composition/container";
import { WaterReading } from "../src/monitoring/WaterReading";
import { Money } from "../src/shared/Money";

// INTEGRATION TESTS against a real PostgreSQL (and Redis, if given). They are SKIPPED unless
// NEEROVA_TEST_DATABASE_URL is set, so `npm test` works on any laptop. CI sets it (see ci.yml);
// locally:  docker compose up -d postgres redis
//           NEEROVA_TEST_DATABASE_URL=postgres://neerova:neerova@localhost:5432/neerova npm test
const url = process.env.NEEROVA_TEST_DATABASE_URL;
const redisUrl = process.env.NEEROVA_TEST_REDIS_URL;
const skip = url ? false : "set NEEROVA_TEST_DATABASE_URL to run PostgreSQL integration tests";
const env = () => ({ ...process.env, NEEROVA_LOG: "off", NEEROVA_AUTONOMY: "AUTONOMOUS", DATABASE_URL: url, REDIS_URL: redisUrl ?? "" });
let db: PgSqlClient;

before(async () => {
  if (!url) return;
  db = PgSqlClient.fromUrl(url, 2);
  await db.query("DROP TABLE IF EXISTS plans, readings, ledger_blocks, payments, outbox, schema_migrations CASCADE");
});
after(async () => { await db?.close(); });

async function restart(c: Container): Promise<Container> { await c.close(); return buildContainerAsync(env()); }

test("migrations run once and are safe to run again", { skip }, async () => {
  assert.deepEqual(await migrate(db), migrations.map((m) => m.id));
  assert.deepEqual(await migrate(db), []);
});

test("plans, decisions and readings survive a restart", { skip }, async () => {
  let c = await buildContainerAsync(env());
  await c.recordReading.execute(new WaterReading("pond_01", "node_01", 6.8, 30, 7.4, new Date()));
  const { plan } = await c.facade.planTonight({ pondId: "pond_01" });
  assert.ok(["APPROVED", "REJECTED"].includes(plan.status));
  const decisionsBefore = c.ledger.entries("pond_01").length;
  assert.ok(decisionsBefore >= 1);

  c = await restart(c);
  const found = c.plans.findById(plan.id);
  assert.equal(found?.status, plan.status);
  assert.deepEqual(found?.slots, plan.slots);
  assert.equal(c.ledger.entries("pond_01").length, decisionsBefore);
  assert.equal(c.ledger.verify().valid, true);
  assert.equal(c.waterQuality.latest("pond_01")?.dissolvedOxygenMgL, 6.8);
  await c.close();
});

test("an approved plan activated before a restart is ACTIVE after it", { skip }, async () => {
  let c = await buildContainerAsync(env());
  await c.recordReading.execute(new WaterReading("pond_02", "node_02", 7.2, 29, 7.5, new Date()));
  const { plan } = await c.facade.planTonight({ pondId: "pond_02" });
  if (plan.status !== "APPROVED") { await c.close(); return; }
  await c.activatePlan.execute(plan.id);
  c = await restart(c);
  assert.equal(c.plans.findById(plan.id)?.status, "ACTIVE");
  await c.close();
});

test("every published plan event is in the outbox and marked dispatched", { skip }, async () => {
  const c = await buildContainerAsync(env());
  await c.recordReading.execute(new WaterReading("pond_01", "node_01", 7.0, 30, 7.5, new Date()));
  await c.facade.planTonight({ pondId: "pond_01" });
  await c.close();
  const { rows } = await db.query<{ pending: string; total: string }>(
    "SELECT count(*) FILTER (WHERE dispatched_at IS NULL) AS pending, count(*) AS total FROM outbox");
  assert.ok(Number(rows[0].total) >= 1);
  assert.equal(Number(rows[0].pending), 0);
});

test("an event stuck in the outbox by a crash is delivered on the next start", { skip }, async () => {
  await db.query("INSERT INTO outbox (id, topic, payload) VALUES ($1, $2, $3::jsonb)",
    ["evt_crashed", "plan.activated", JSON.stringify({ type: "plan.activated", planId: "plan_x", pondId: "pond_01", pondName: "P", ownerContact: "+8801700000001" })]);
  const c = await buildContainerAsync(env());
  assert.ok(c.ledger.entries("pond_01").some((d) => d.ref === "plan_x"));
  await c.close();
  const { rows } = await db.query<{ dispatched_at: Date | null }>("SELECT dispatched_at FROM outbox WHERE id = 'evt_crashed'");
  assert.notEqual(rows[0].dispatched_at, null);
});

test("plan ids from a restarted API never overwrite stored plans", { skip }, async () => {
  let c = await buildContainerAsync(env());
  await c.recordReading.execute(new WaterReading("pond_01", "node_01", 7.1, 30, 7.5, new Date()));
  const a = (await c.facade.planTonight({ pondId: "pond_01" })).plan;
  c = await restart(c);
  await c.recordReading.execute(new WaterReading("pond_01", "node_01", 7.1, 30, 7.5, new Date()));
  const b = (await c.facade.planTonight({ pondId: "pond_01" })).plan;
  assert.notEqual(a.id, b.id);
  assert.ok(c.plans.findById(a.id));
  await c.close();
});

test("a subscription charge is never repeated, even after a restart", { skip }, async () => {
  let c = await buildContainerAsync(env());
  const first = await c.payments.chargeSubscription("farm_01", "2027-01", Money.of(499));
  c = await restart(c);
  const again = await c.payments.chargeSubscription("farm_01", "2027-01", Money.of(499));
  assert.equal(again.reference, first.reference);
  await c.close();
  const { rows } = await db.query<{ n: string }>("SELECT count(*) AS n FROM payments WHERE idempotency_key = 'sub-farm_01-2027-01'");
  assert.equal(Number(rows[0].n), 1);
});

test("editing a ledger row by hand is detected after a restart", { skip }, async () => {
  await db.query("UPDATE ledger_blocks SET data = '{\"kind\":\"forged\"}' WHERE idx = 1");
  const c = await buildContainerAsync(env());
  const v = c.ledger.verify();
  assert.equal(v.valid, false);
  assert.equal(v.firstInvalid, 1);
  await c.close();
});
