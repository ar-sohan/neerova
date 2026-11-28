import { test } from "node:test"; import assert from "node:assert/strict";
import { TopicBroker } from "../src/iot/TopicBroker";
import { EdgeProcessor, ForwardedReading } from "../src/iot/EdgeProcessor";
import { PondNode } from "../src/iot/PondNode";
function setup() {
  const b = new TopicBroker(); const sent: ForwardedReading[] = [];
  const edge = new EdgeProcessor(b, (r) => { sent.push(r); }, { deadbandMgL: 0.2, heartbeatMs: 600_000, criticalDoMgL: 2, aeratorsFor: () => 3 });
  return { b, sent, edge, node: new PondNode(b, "f1", "p1", 3, 1.0) };
}
test("deadband filter: tiny DO changes are not forwarded to the cloud", () => {
  const { sent, edge, node } = setup(); const t = 1_000_000;
  node.sample(6.0, 29, 7.4, t); node.sample(6.05, 29, 7.4, t + 60_000); node.sample(5.7, 29, 7.4, t + 120_000);
  assert.equal(sent.length, 2); assert.equal(edge.stats.filtered, 1);
});
test("critical DO: the edge commands the pond node locally, before any cloud involvement", () => {
  const { node, edge } = setup();
  node.sample(1.8, 30, 7.3);
  assert.equal(edge.stats.localCommands, 1); assert.equal(node.aeratorsOn, 3);
});
test("offline: readings are buffered and flushed in order on reconnect", async () => {
  const { sent, edge, node } = setup(); edge.setOnline(false);
  node.sample(6, 29, 7.4, 1); node.sample(5, 29, 7.4, 2); node.sample(4, 29, 7.4, 3);
  assert.equal(sent.length, 0); assert.equal(edge.bufferedCount(), 3);
  edge.setOnline(true); await new Promise((r) => setImmediate(r));
  assert.deepEqual(sent.map((s) => s.msg.doMgL), [6, 5, 4]);
});
