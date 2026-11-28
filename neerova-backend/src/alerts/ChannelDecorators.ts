import { Logger } from "../shared/types";
import { AlertChannel, ChannelKind } from "./AlertChannel";
// DECORATOR (Week 4). A decorator wraps an AlertChannel and IS an AlertChannel, so wrappers stack in
// any order: new LoggingChannel(new RetryingChannel(new SmsChannel())). Behaviour is added without a
// subclass per combination (no LoggingRetryingSmsChannel class explosion).
export abstract class ChannelDecorator implements AlertChannel {
  constructor(protected readonly inner: AlertChannel) {}
  get kind(): ChannelKind { return this.inner.kind; }
  abstract send(to: string, message: string): Promise<void>;
}
export class LoggingChannel extends ChannelDecorator {
  constructor(inner: AlertChannel, private readonly logger: Logger) { super(inner); }
  async send(to: string, message: string): Promise<void> {
    this.logger.info("channel.send", { kind: this.kind, to });
    await this.inner.send(to, message);
  }
}
// SMS gateways and push services fail transiently; a critical alert is worth a few retries.
export class RetryingChannel extends ChannelDecorator {
  constructor(inner: AlertChannel, private readonly attempts = 3) {
    super(inner);
    if (attempts < 1) throw new Error("attempts must be >= 1");
  }
  async send(to: string, message: string): Promise<void> {
    let lastError: unknown;
    for (let i = 1; i <= this.attempts; i++) {
      try { await this.inner.send(to, message); return; } catch (err) { lastError = err; }
    }
    throw lastError;
  }
}
// Bangla-first: prefix every message with a short Bangla heading for farmers.
export class BanglaPrefixChannel extends ChannelDecorator {
  async send(to: string, message: string): Promise<void> { await this.inner.send(to, `নীরোভা সতর্কতা: ${message}`); }
}
