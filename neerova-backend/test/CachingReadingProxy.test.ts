import { test } from "node:test"; import assert from "node:assert/strict";
import { CachingReadingProxy } from "../src/monitoring/CachingReadingProxy";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { reading } from "./support/fixtures";
test("Proxy: same interface; latest() is served from cache after the first miss", () => {
  const real = new InMemoryReadingRepository(); real.append(reading(6));
  const proxy = new CachingReadingProxy(real);
  assert.equal(proxy.latest("pond_01")?.dissolvedOxygenMgL, 6);
  assert.equal(proxy.latest("pond_01")?.dissolvedOxygenMgL, 6);
  assert.deepEqual(proxy.stats(), { hits: 1, misses: 1 });
});
test("append writes through and refreshes the cached latest value", () => {
  const real = new InMemoryReadingRepository(); const proxy = new CachingReadingProxy(real);
  proxy.append(reading(6)); proxy.append(reading(4));
  assert.equal(proxy.latest("pond_01")?.dissolvedOxygenMgL, 4);
  assert.equal(real.history("pond_01", 10).length, 2);
});
