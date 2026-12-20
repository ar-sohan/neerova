import { test, after } from "node:test";
import assert from "node:assert/strict";
import { RedisKeyValueStore } from "../src/persistence/redis/RedisKeyValueStore";

// Runs against a real Redis only when NEEROVA_TEST_REDIS_URL is set (CI and docker compose provide one).
const url = process.env.NEEROVA_TEST_REDIS_URL;
const skip = url ? false : "set NEEROVA_TEST_REDIS_URL to run Redis integration tests";
let kv: RedisKeyValueStore | undefined;
after(async () => { await kv?.close(); });

test("Redis: values round-trip, expire on time, and can be listed by prefix", { skip }, async () => {
  kv = await RedisKeyValueStore.connect(url!);
  const id = `test:${Date.now()}`;
  await kv.set(`${id}:a`, "hello");
  await kv.set(`${id}:b`, "short-lived", 50);
  assert.equal(await kv.get(`${id}:a`), "hello");
  assert.deepEqual((await kv.keys(`${id}:`)).sort(), [`${id}:a`, `${id}:b`]);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(await kv.get(`${id}:b`), undefined);
});
