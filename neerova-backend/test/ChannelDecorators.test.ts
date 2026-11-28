import { test } from "node:test"; import assert from "node:assert/strict";
import { LoggingChannel, RetryingChannel, BanglaPrefixChannel } from "../src/alerts/ChannelDecorators";
import { AlertChannel } from "../src/alerts/AlertChannel";
import { SmsChannel } from "../src/alerts/SmsChannel";
test("Decorators stack, keep the channel kind, and add behaviour", async () => {
  const sms = new SmsChannel(); const logs: string[] = [];
  const ch = new LoggingChannel(new RetryingChannel(new BanglaPrefixChannel(sms)), { info: (m) => logs.push(m), warn() {}, error() {} });
  await ch.send("+880", "DO low");
  assert.equal(ch.kind, "sms"); assert.deepEqual(logs, ["channel.send"]);
  assert.match(sms.outbox[0].message, /নীরোভা সতর্কতা: DO low/);
});
test("RetryingChannel succeeds after transient failures", async () => {
  let calls = 0;
  const flaky: AlertChannel = { kind: "push", async send() { if (++calls < 3) throw new Error("timeout"); } };
  await new RetryingChannel(flaky, 3).send("x", "y");
  assert.equal(calls, 3);
  await assert.rejects(new RetryingChannel({ kind: "push", async send() { throw new Error("down"); } }, 2).send("x", "y"), /down/);
});
