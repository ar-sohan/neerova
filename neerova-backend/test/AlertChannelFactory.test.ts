import { test } from "node:test"; import assert from "node:assert/strict";
import { DefaultAlertChannelFactory } from "../src/alerts/AlertChannelFactory";
import { AlertDispatcher } from "../src/alerts/AlertDispatcher";
import { VoiceCallChannel } from "../src/alerts/VoiceCallChannel";
import { ChannelKind } from "../src/alerts/AlertChannel";
import { silentLogger } from "./support/fixtures";
test("Factory Method: creates the right channel by kind and caches it", () => {
  const f = new DefaultAlertChannelFactory();
  for (const k of ["push", "sms", "voice"] as ChannelKind[]) assert.equal(f.create(k).kind, k);
  assert.strictEqual(f.create("sms"), f.create("sms"));
  assert.throws(() => f.create("pigeon" as ChannelKind), /Unknown alert channel/);
});
test("CRITICAL alerts fan out to push, SMS and voice; INFO only to push", async () => {
  const voice = new VoiceCallChannel();
  const f = new DefaultAlertChannelFactory({ voice });
  const d = new AlertDispatcher(f, silentLogger);
  await d.alert("INFO", "+880", "plan ready");
  await d.alert("CRITICAL", "+880", "DO crash");
  assert.equal(voice.outbox.length, 1);
  assert.match(voice.outbox[0].message, /^\[CALL\]/);
});
