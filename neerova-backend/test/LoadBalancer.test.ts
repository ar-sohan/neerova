import { test } from "node:test"; import assert from "node:assert/strict";
import { RoundRobinBalancer, LeastConnectionsBalancer, Backend } from "../src/scaling/LoadBalancer";
const pool = (): Backend[] => [{ id: "i-1", healthy: true, activeConnections: 40 }, { id: "i-2", healthy: false, activeConnections: 0 }, { id: "i-3", healthy: true, activeConnections: 5 }];
test("round robin cycles over healthy instances only", () => {
  const lb = new RoundRobinBalancer();
  assert.deepEqual([lb.pick(pool()), lb.pick(pool()), lb.pick(pool())].map((b) => b?.id), ["i-1", "i-3", "i-1"]);
});
test("least connections picks the idlest healthy instance (for long-lived edge streams)", () => {
  assert.equal(new LeastConnectionsBalancer().pick(pool())?.id, "i-3");
  assert.equal(new RoundRobinBalancer().pick([{ id: "x", healthy: false, activeConnections: 0 }]), null);
});
