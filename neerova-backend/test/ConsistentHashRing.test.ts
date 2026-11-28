import { test } from "node:test"; import assert from "node:assert/strict";
import { ConsistentHashRing } from "../src/scaling/ConsistentHashRing";
import { ShardedReadingRepository } from "../src/scaling/ShardedReadingRepository";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { ReadingRepository } from "../src/monitoring/ReadingRepository";
import { reading } from "./support/fixtures";
const ponds = Array.from({ length: 2000 }, (_, i) => `pond_${i}`);
test("adding a 4th shard moves only about a quarter of the ponds (vs ~75% with hash % N)", () => {
  const ring = new ConsistentHashRing(); ["a", "b", "c"].forEach((n) => ring.addNode(n));
  const before = ponds.map((p) => ring.nodeFor(p));
  ring.addNode("d");
  const moved = ponds.filter((p, i) => ring.nodeFor(p) !== before[i]).length / ponds.length;
  assert.ok(moved > 0.1 && moved < 0.4, `moved ${moved}`);
  const modMoved = ponds.filter((p) => { const h = [...p].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) >>> 0; return h % 3 !== h % 4; }).length / ponds.length;
  assert.ok(modMoved > 0.6, `modulo moved ${modMoved}`);
});
test("load spreads across shards; one pond's readings stay on one shard", () => {
  const shards = new Map<string, ReadingRepository>([["a", new InMemoryReadingRepository()], ["b", new InMemoryReadingRepository()], ["c", new InMemoryReadingRepository()]]);
  const repo = new ShardedReadingRepository(shards);
  const counts: Record<string, number> = {};
  for (const p of ponds) counts[repo.shardFor(p)] = (counts[repo.shardFor(p)] ?? 0) + 1;
  for (const n of ["a", "b", "c"]) assert.ok(counts[n] > 400, JSON.stringify(counts));
  repo.append(reading(6, undefined, "pond_7")); repo.append(reading(5, undefined, "pond_7"));
  assert.equal(repo.history("pond_7", 10).length, 2);
  assert.equal(shards.get(repo.shardFor("pond_7"))!.history("pond_7", 10).length, 2);
});
