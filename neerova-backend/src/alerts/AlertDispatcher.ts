import { Logger } from "../shared/types";
import { ChannelKind } from "./AlertChannel";
import { AlertChannelFactory } from "./AlertChannelFactory";
// SRP (owner: Md. Tanzimul Islam): decides WHICH channels an alert goes to, by severity.
// Week 3: channels now come from the Factory Method instead of being passed in one by one.
//   INFO -> push.  CRITICAL -> push + SMS + voice call (a dead phone or a sleeping farmer must not hide a fish kill).
export type Severity = "INFO" | "CRITICAL";
export const routing: Record<Severity, ChannelKind[]> = { INFO: ["push"], CRITICAL: ["push", "sms", "voice"] };
export class AlertDispatcher {
  constructor(private readonly channels: AlertChannelFactory, private readonly logger: Logger) {}
  async alert(severity: Severity, to: string, message: string): Promise<void> {
    const kinds = routing[severity];
    for (const kind of kinds) await this.channels.create(kind).send(to, message);
    this.logger.info("alert.sent", { severity, to, channels: kinds });
  }
}
