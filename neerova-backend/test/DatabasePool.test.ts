import { test, beforeEach } from "node:test"; import assert from "node:assert/strict";
import { DatabasePool, PoolExhaustedError } from "../src/infrastructure/DatabasePool";
beforeEach(() => DatabasePool.resetForTests());
test("Singleton: getInstance always returns the same pool", () => {
  assert.strictEqual(DatabasePool.getInstance(), DatabasePool.getInstance({ maxConnections: 99 }));
});
test("the shared pool caps connections and reuses released ones", () => {
  const pool = DatabasePool.getInstance({ maxConnections: 2 });
  const a = pool.acquire(); pool.acquire();
  assert.throws(() => pool.acquire(), PoolExhaustedError);
  pool.release(a);
  assert.equal(pool.acquire().id, a.id);
  assert.equal(pool.stats().created, 2);
});
