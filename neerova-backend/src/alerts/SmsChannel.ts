import { AlertChannel } from "./AlertChannel";
// Stand-in for Twilio SMS. Farmers without smartphones still get critical alerts by SMS.
export class SmsChannel implements AlertChannel {
  readonly kind = "sms" as const;
  readonly outbox: { to: string; message: string }[] = [];
  async send(to: string, message: string): Promise<void> { this.outbox.push({ to, message: `[SMS] ${message}` }); }
}
