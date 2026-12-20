import { test } from "node:test";
import assert from "node:assert/strict";
import { AerationPlan } from "../src/planning/AerationPlan";
import { Money } from "../src/shared/Money";
import { HashChain, Block } from "../src/ledger/HashChain";
import { DecisionLedger } from "../src/ledger/DecisionLedger";
import { SqlWriteQueue } from "../src/persistence/SqlWriteQueue";
import { SqlClient, TransactionalSql } from "../src/persistence/SqlClient";
import { InMemoryOutboxStore, OutboxEventBroker } from "../src/messaging/Outbox";
import { IdempotentPaymentGateway, InMemoryPaymentStore } from "../src/payments/IdempotentPaymentGateway";
import { BkashGateway } from "../src/payments/BkashGateway";
import { InMemoryKeyValueStore } from "../src/persistence/KeyValueStore";
import { SharedWeatherCache } from "../src/weather/SharedWeatherCache";
import { SimulatedWeatherApi } from "../src/weather/SimulatedWeatherApi";
import { SharedLatestReadings } from "../src/persistence/SharedLatestReadings";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { RedisKeyValueStore, RedisLike } from "../src/persistence/redis/RedisKeyValueStore";
import { reading } from "./support/fixtures";
import { UniqueIdGenerator } from "../src/shared/UniqueIdGenerator";

// A fake database that records what was committed, and can be told to fail.
class FakeDb implements TransactionalSql {
  committed: string[][] = [];
  failNext = 0;
  async query() { return { rows: [], rowCount: 0 }; }
  async transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T> {
    const batch: string[] = [];
    const result = await work({ query: async (sql: string) => { batch.push(sql); return { rows: [], rowCount: 1 }; } });
    if (this.failNext > 0) { this.failNext--; throw new Error("connection refused"); }
    this.committed.push(batch);
    return result;
  }
  async close() {}
}
const st = (sql: string) => ({ sql, params: [] });

test("a plan survives a snapshot/restore round trip in the same lifecycle state", () => {
  const plan = new AerationPlan("plan_1", "pond_01", "agent", [{ hour: 18, aeratorsOn: 0 }], new Date("2026-12-01T18:00:00Z"));
  plan.approve([{ hour: 18, aeratorsOn: 2 }], 3, Money.of(25.5), ["repaired"]);
  plan.confirmBy("user_01");
  const restored = AerationPlan.restore(JSON.parse(JSON.stringify(plan.toSnapshot())));
  assert.equal(restored.status, "APPROVED");
  assert.equal(restored.cost?.toString(), "25.50 BDT");
  assert.deepEqual(restored.slots, [{ hour: 18, aeratorsOn: 2 }]);
  assert.equal(restored.confirmedBy, "user_01");
  restored.activate();                                   // the State object works after loading
  assert.equal(restored.status, "ACTIVE");
  const rejected = AerationPlan.restore({ ...plan.toSnapshot(), status: "REJECTED" });
  assert.throws(() => rejected.activate(), /cannot activate a plan that is REJECTED/);
});

test("a hash chain continues from stored blocks and reports each new block", () => {
  const original = new HashChain(); original.append("a"); original.append("b");
  const stored: Block[] = original.all().map((b) => ({ ...b }));
  const seen: number[] = [];
  const reloaded = new HashChain(undefined, stored);
  reloaded.onAppend((b) => seen.push(b.index));
  const ledger = new DecisionLedger(reloaded);
  ledger.record({ kind: "plan.approved", pondId: "pond_01", ref: "plan_9", detail: "ok" });
  assert.deepEqual(seen, [3]);
  assert.equal(ledger.verify().valid, true);
  assert.throws(() => new HashChain(undefined, [stored[0], stored[2]]), /gap at block 1/);
});

test("the write queue commits statements from the same tick in ONE transaction", async () => {
  const db = new FakeDb();
  const q = new SqlWriteQueue(db, "plans");
  q.enqueue(st("INSERT plan")); q.enqueue(st("INSERT outbox"));
  await q.flush();
  assert.deepEqual(db.committed, [["INSERT plan", "INSERT outbox"]]);
  assert.equal(q.stats().committedStatements, 2);
});

test("a failed batch is kept, flush() rejects, and the next flush commits it in order", async () => {
  const db = new FakeDb(); db.failNext = 1;
  const q = new SqlWriteQueue(db, "plans", undefined, 60_000);
  q.enqueue(st("one"));
  await assert.rejects(q.flush(), /connection refused/);
  assert.equal(q.stats().pending, 1);
  q.enqueue(st("two"));
  await q.flush();
  assert.deepEqual(db.committed, [["one", "two"]]);
  assert.equal(q.stats().failures, 1);
});

test("outbox broker: record, commit, deliver, then mark dispatched", async () => {
  const store = new InMemoryOutboxStore();
  let n = 0;
  const broker = new OutboxEventBroker(store, undefined, () => `evt_${++n}`);
  const order: string[] = [];
  broker.subscribe("plan.approved", () => { order.push(`deliver(commits=${store.commits})`); });
  await broker.publish("plan.approved", { planId: "plan_1" });
  assert.deepEqual(order, ["deliver(commits=1)"]);         // delivered only after the commit
  assert.equal(store.rows.get("evt_1")?.dispatched, true);
});

test("outbox broker: events committed but never delivered are replayed at start-up", async () => {
  const store = new InMemoryOutboxStore();
  store.add({ id: "evt_crash", topic: "plan.activated", payload: { planId: "plan_7" } });   // crash happened here
  const broker = new OutboxEventBroker(store);
  const got: unknown[] = [];
  broker.subscribe("plan.activated", (p) => { got.push(p); });
  assert.equal(await broker.replayPending(), 1);
  assert.deepEqual(got, [{ planId: "plan_7" }]);
  assert.equal(await broker.replayPending(), 0);
});

test("a durable idempotency record means a restarted gateway never charges twice", async () => {
  const store = new InMemoryPaymentStore();
  const first = new IdempotentPaymentGateway(new BkashGateway(), store);
  const a = await first.charge(Money.of(499), "sub-farm_01-2026-12");
  const afterRestart = new IdempotentPaymentGateway(new BkashGateway(), store);   // fresh bKash stand-in, empty memory
  const b = await afterRestart.charge(Money.of(499), "sub-farm_01-2026-12");
  assert.equal(b.reference, a.reference);
  assert.equal(store.size(), 1);
});

test("shared weather cache: two API instances, one weather call", async () => {
  const kv = new InMemoryKeyValueStore();
  const api = new SimulatedWeatherApi();
  const instanceA = new SharedWeatherCache(api, kv, 60_000), instanceB = new SharedWeatherCache(api, kv, 60_000);
  await instanceA.tonight("farm_01");
  await new Promise((r) => setImmediate(r));               // the cache write is fire-and-forget
  const w = await instanceB.tonight("farm_01");
  assert.equal(api.calls, 1);
  assert.equal(w.farmId, "farm_01");
});

test("shared weather cache: a broken Redis is not a weather outage", async () => {
  const broken = { get: async () => { throw new Error("ECONNREFUSED"); }, set: async () => { throw new Error("ECONNREFUSED"); }, keys: async () => [] };
  const w = await new SharedWeatherCache(new SimulatedWeatherApi(), broken, 1000).tonight("farm_02");
  assert.equal(w.farmId, "farm_02");
});

test("latest readings are mirrored to the key-value store and reloaded after a restart", async () => {
  const kv = new InMemoryKeyValueStore();
  const live = new SharedLatestReadings(new InMemoryReadingRepository(), kv, 60_000);
  live.append(reading(6.1, "2026-12-01T17:00:00Z"));
  live.append(reading(5.2, "2026-12-01T18:00:00Z"));
  await new Promise((r) => setImmediate(r));
  const fresh = new InMemoryReadingRepository();
  assert.equal(await SharedLatestReadings.hydrate(kv, fresh), 1);
  assert.equal(fresh.latest("pond_01")?.dissolvedOxygenMgL, 5.2);
});

test("the Redis adapter namespaces keys and passes the expiry in milliseconds", async () => {
  const calls: unknown[][] = [];
  const fake: RedisLike = {
    get: async (k) => (k === "neerova:a" ? "1" : null),
    set: async (...args) => { calls.push(args); return "OK"; },
    scanIterator: async function* () { yield "neerova:reading:latest:pond_01"; },
    quit: async () => "OK",
  };
  const kv = new RedisKeyValueStore(fake);
  assert.equal(await kv.get("a"), "1");
  assert.equal(await kv.get("b"), undefined);
  await kv.set("w", "x", 1500);
  assert.deepEqual(calls, [["neerova:w", "x", { PX: 1500 }]]);
  assert.deepEqual(await kv.keys("reading:latest:"), ["reading:latest:pond_01"]);
});

test("unique ids never repeat across restarts and sort by creation time", () => {
  let t = 1_700_000_000_000;
  const first = new UniqueIdGenerator(() => t, () => "aaaaaa").next("plan");
  t += 1;
  const afterRestart = new UniqueIdGenerator(() => t, () => "bbbbbb").next("plan");
  assert.notEqual(first, afterRestart);
  assert.ok(first < afterRestart);
  assert.match(new UniqueIdGenerator().next("plan"), /^plan_[0-9a-z]+_[0-9a-f]{6}$/);
});
