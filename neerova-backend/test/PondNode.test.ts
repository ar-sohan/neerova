import { test } from "node:test"; import assert from "node:assert/strict";
import { TopicBroker } from "../src/iot/TopicBroker";
import { PondNode } from "../src/iot/PondNode";
import { topic } from "../src/iot/MqttTopics";
test("reflex: low DO switches every aerator on with no network round-trip", () => {
  const b = new TopicBroker(); const node = new PondNode(b, "f1", "p1", 3);
  node.sample(5.5, 29, 7.4); assert.equal(node.aeratorsOn, 0);
  node.sample(2.1, 29, 7.4); assert.equal(node.aeratorsOn, 3);
});
test("dead probe -> night timer fallback", () => {
  const node = new PondNode(new TopicBroker(), "f1", "p1", 2);
  node.sample(null, 29, 7.4, Date.now(), 23); assert.equal(node.aeratorsOn, 2);
  node.sample(null, 29, 7.4, Date.now(), 14); assert.equal(node.aeratorsOn, 0);
});
test("commands are idempotent (a redelivered commandId is ignored) and acknowledged on /state", () => {
  const b = new TopicBroker(); const node = new PondNode(b, "f1", "p1", 4); const states: unknown[] = [];
  b.subscribe(topic.state("f1", "p1"), (_t, p) => states.push(p));
  b.publish(topic.cmd("f1", "p1"), { commandId: "c1", aeratorsOn: 2, reason: "plan" }, 2);
  node.aeratorsOn = 0; // e.g. someone switched them off by hand
  b.publish(topic.cmd("f1", "p1"), { commandId: "c1", aeratorsOn: 2, reason: "plan" }, 2);
  assert.equal(node.aeratorsOn, 0); assert.equal(states.length, 1);
});
