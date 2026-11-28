import { test } from "node:test"; import assert from "node:assert/strict";
import { speciesProfileFactory } from "../src/species/SpeciesProfileFactory";
import { FeedingPlanner } from "../src/feeding/FeedingPlanner";
import { InMemoryPondRepository } from "../src/ponds/InMemoryPondRepository";
import { InMemoryReadingRepository } from "../src/monitoring/InMemoryReadingRepository";
import { Pond } from "../src/ponds/Pond";
test("Abstract Factory: each species yields a consistent family of thresholds + feeding policy", () => {
  const shrimp = speciesProfileFactory("shrimp"), pang = speciesProfileFactory("Pangasius");
  assert.ok(shrimp.createOxygenThresholds().minSafeDoMgL > pang.createOxygenThresholds().minSafeDoMgL);
  assert.ok(pang.createFeedingPolicy().feedRatePct > shrimp.createFeedingPolicy().feedRatePct);
  assert.equal(speciesProfileFactory("unknown").species, "tilapia");
});
test("the feeding planner follows the pond's species family", () => {
  const ponds = new InMemoryPondRepository();
  ponds.save(new Pond("p", "f", "P", 1000, 1, "pangasius", 1000, [], "x"));
  assert.equal(new FeedingPlanner(ponds, new InMemoryReadingRepository()).planDailyRation("p").totalKg, 40);
});
