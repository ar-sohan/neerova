import { FetchLike } from "../ai/OpenAiCompatibleLlm";
import { AlertChannel } from "../alerts/AlertChannel";
// REAL SMS (Week 16, ADR-027): Twilio's Messages API behind the AlertChannel port that SmsChannel (the
// stand-in) implemented. Every Week 4 decorator still applies: LoggingChannel(RetryingChannel(
// BanglaPrefixChannel(TwilioSmsChannel))). Phone OTP codes use it too.
//   POST https://api.twilio.com/2010-04-01/Accounts/{AccountSid}/Messages.json
//   form fields: To, From (or MessagingServiceSid), Body; HTTP Basic auth with AccountSid:AuthToken.
// Sending real SMS costs money per message; use a Twilio trial account for the pilot.
export interface TwilioConfig { accountSid: string; authToken: string; from?: string; messagingServiceSid?: string; }

export class TwilioSmsChannel implements AlertChannel {
  readonly kind = "sms" as const;
  constructor(private readonly cfg: TwilioConfig, private readonly fetchImpl?: FetchLike, private readonly baseUrl = "https://api.twilio.com") {
    if (!cfg.accountSid || !cfg.authToken) throw new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required");
    if (!cfg.from && !cfg.messagingServiceSid) throw new Error("set TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID");
  }
  async send(to: string, message: string): Promise<void> {
    const form = new URLSearchParams({ To: to, Body: message });
    if (this.cfg.messagingServiceSid) form.set("MessagingServiceSid", this.cfg.messagingServiceSid);
    else form.set("From", this.cfg.from!);
    const f = this.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    const res = await f(`${this.baseUrl}/2010-04-01/Accounts/${encodeURIComponent(this.cfg.accountSid)}/Messages.json`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${Buffer.from(`${this.cfg.accountSid}:${this.cfg.authToken}`).toString("base64")}`,
      },
      body: form.toString(),
    });
    // Throwing lets the Week 4 RetryingChannel decorator try again for temporary failures.
    if (!res.ok) throw new Error(`Twilio answered HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  }
}
