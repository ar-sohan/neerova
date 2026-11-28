import { test } from "node:test"; import assert from "node:assert/strict";
import { TopicBroker } from "../src/iot/TopicBroker";
import { topic, parsePondTopic } from "../src/iot/MqttTopics";
test("MQTT wildcards: '+' matches one level, '#' the rest", () => {
  assert.equal(TopicBroker.matches("farm/+/pond/+/telemetry", "farm/f1/pond/p1/telemetry"), true);
  assert.equal(TopicBroker.matches("farm/+/pond/+/telemetry", "farm/f1/pond/p1/cmd"), false);
  assert.equal(TopicBroker.matches("farm/f1/#", "farm/f1/pond/p1/alert"), true);
  assert.equal(TopicBroker.matches("farm/+", "farm/f1/pond"), false);
});
test("publishers and subscribers only share topics", () => {
  const b = new TopicBroker(); const got: string[] = [];
  b.subscribe("farm/f1/pond/+/telemetry", (t) => got.push(t));
  b.subscribe("farm/#", (t) => got.push(`all:${t}`));
  assert.equal(b.publish(topic.telemetry("f1", "p9"), {}), 2);
  assert.deepEqual(parsePondTopic(topic.cmd("f1", "p9")), { farmId: "f1", pondId: "p9", kind: "cmd" });
});
