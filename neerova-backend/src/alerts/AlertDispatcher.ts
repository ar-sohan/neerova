import { Logger } from "../shared/types";
import { AlertChannel } from "./AlertChannel";
// SRP (owner: Md. Tanzimul Islam): decides WHICH channels an alert goes to, by severity.
// INFO -> push only. CRITICAL -> push AND sms (a dead phone battery must not hide a fish kill).
export type Severity = "INFO" | "CRITICAL";
export class AlertDispatcher {
  constructor(private readonly push: AlertChannel, private readonly sms: AlertChannel, private readonly logger: Logger) {}
  async alert(severity: Severity, to: string, message: string): Promise<void> {
    const channels = severity === "CRITICAL" ? [this.push, this.sms] : [this.push];
    for (const ch of channels) await ch.send(to, message);
    this.logger.info("alert.sent", { severity, to, channels: channels.map((c) => c.kind) });
  }
}
