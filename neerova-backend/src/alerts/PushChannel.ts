import { AlertChannel } from "./AlertChannel";
// Stand-in for Firebase Cloud Messaging. Keeps an outbox so tests and demos can inspect it.
export class PushChannel implements AlertChannel {
  readonly kind = "push" as const;
  readonly outbox: { to: string; message: string }[] = [];
  async send(to: string, message: string): Promise<void> { this.outbox.push({ to, message }); }
}
