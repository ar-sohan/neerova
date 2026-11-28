import { AlertChannel } from "./AlertChannel";
// Added in Week 3: an automated Bangla voice call for critical alerts at night (a stand-in for an
// IVR provider). It is created only through the factory — no caller writes `new VoiceCallChannel()`.
export class VoiceCallChannel implements AlertChannel {
  readonly kind = "voice" as const;
  readonly outbox: { to: string; message: string }[] = [];
  async send(to: string, message: string): Promise<void> { this.outbox.push({ to, message: `[CALL] ${message}` }); }
}
