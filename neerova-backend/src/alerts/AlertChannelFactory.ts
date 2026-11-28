import { ValidationError } from "../shared/errors";
import { AlertChannel, ChannelKind } from "./AlertChannel";
import { PushChannel } from "./PushChannel";
import { SmsChannel } from "./SmsChannel";
import { VoiceCallChannel } from "./VoiceCallChannel";
// FACTORY METHOD (Week 3, owner: Md. Tanzimul Islam). Callers ask for a channel BY KIND; they never
// write `new PushChannel()`. A new channel (e.g. WhatsApp) = one channel class + one case here;
// AlertDispatcher and every use case stay untouched (OCP).
export interface AlertChannelFactory { create(kind: ChannelKind): AlertChannel; }

// Caches one instance per kind (so an outbox persists) and lets the composition root override a kind.
export class DefaultAlertChannelFactory implements AlertChannelFactory {
  private readonly cache = new Map<ChannelKind, AlertChannel>();
  constructor(private readonly overrides: Partial<Record<ChannelKind, AlertChannel>> = {}) {}
  create(kind: ChannelKind): AlertChannel {
    const cached = this.cache.get(kind);
    if (cached) return cached;
    const channel = this.overrides[kind] ?? this.build(kind);
    this.cache.set(kind, channel);
    return channel;
  }
  protected build(kind: ChannelKind): AlertChannel {
    switch (kind) {
      case "push": return new PushChannel();
      case "sms": return new SmsChannel();
      case "voice": return new VoiceCallChannel();
      default: throw new ValidationError(`Unknown alert channel: ${String(kind)}`);
    }
  }
}
