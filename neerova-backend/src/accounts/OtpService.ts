import { randomInt, timingSafeEqual } from "crypto";
import { Clock } from "../shared/types";
import { AlertChannel } from "../alerts/AlertChannel";
import { AccountRepository } from "./AccountRepository";
import { JwtService } from "../security/JwtService";
import { ValidationError, AppError } from "../shared/errors";
// Phone OTP login (Week 9): request -> 6-digit code by SMS (5-minute TTL, 3 attempts) -> verify -> JWT.
export class UnauthorizedError extends AppError { constructor(m: string) { super(m, 401, "UNAUTHORIZED"); } }
export class TooManyRequestsError extends AppError { constructor(m: string) { super(m, 429, "RATE_LIMITED"); } }
// Bugfix (abuse): before, every new code reset the 3-guess limit, every request sent a paid SMS, and an
// unknown number got a 404 that told anyone which phone numbers have accounts. Now, per phone and per
// 15-minute window: at most 5 codes are sent and at most 5 wrong guesses are allowed in total (each code
// still dies after 3). An unknown number gets the same 202 as a real one, and no SMS is sent.
interface PendingLogin { code?: string; expiresAt: number; attempts: number; windowStart: number; sends: number; failures: number; }
export class OtpService {
  private readonly pending = new Map<string, PendingLogin>();
  private calls = 0;
  constructor(
    private readonly accounts: AccountRepository, private readonly sms: AlertChannel, private readonly jwt: JwtService,
    private readonly clock: Clock, private readonly generate: () => string = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
    private readonly ttlMs = 5 * 60_000, private readonly maxAttempts = 3,
    private readonly windowMs = 15 * 60_000, private readonly maxSendsPerWindow = 5, private readonly maxFailuresPerWindow = 5,
  ) {}
  async request(phone: string): Promise<{ sent: true }> {
    const now = this.clock.now().getTime();
    this.sweep(now);
    if (!this.accounts.findByPhone(phone)) return { sent: true };          // same answer: no account enumeration
    const p = this.windowFor(phone, now);
    if (p.sends >= this.maxSendsPerWindow) throw new TooManyRequestsError("too many codes requested; try again in 15 minutes");
    if (p.failures >= this.maxFailuresPerWindow) throw new TooManyRequestsError("too many wrong codes; try again in 15 minutes");
    const code = this.generate();
    Object.assign(p, { code, expiresAt: now + this.ttlMs, attempts: 0, sends: p.sends + 1 });
    await this.sms.send(phone, `Your Neerova login code is ${code}. It expires in 5 minutes.`);
    return { sent: true };
  }
  verify(phone: string, code: string): { token: string; role: string; farmId?: string } {
    if (!/^\d{6}$/.test(code)) throw new ValidationError("code must be 6 digits");
    const now = this.clock.now().getTime();
    const p = this.pending.get(phone);
    if (!p || !p.code || p.expiresAt <= now) { if (p) p.code = undefined; throw new UnauthorizedError("code expired or not requested"); }
    if (p.failures >= this.maxFailuresPerWindow) { p.code = undefined; throw new TooManyRequestsError("too many wrong codes; try again in 15 minutes"); }
    if (!sameCode(p.code, code)) {
      p.failures++;
      if (++p.attempts >= this.maxAttempts) p.code = undefined;            // this code is used up
      throw new UnauthorizedError(p.code ? "wrong code" : "too many attempts");
    }
    this.pending.delete(phone);
    const a = this.accounts.findByPhone(phone)!;
    return { token: this.jwt.sign({ sub: a.userId, role: a.role, farmId: a.farmId }), role: a.role, farmId: a.farmId };
  }
  private windowFor(phone: string, now: number): PendingLogin {
    let p = this.pending.get(phone);
    if (!p || now - p.windowStart >= this.windowMs) { p = { expiresAt: 0, attempts: 0, windowStart: now, sends: 0, failures: 0 }; this.pending.set(phone, p); }
    return p;
  }
  /** Bugfix (memory): drop finished windows now and then, so the map cannot grow without limit. */
  private sweep(now: number): void {
    if (++this.calls % 100 !== 0) return;
    for (const [phone, p] of this.pending) if (now - p.windowStart >= this.windowMs && p.expiresAt <= now) this.pending.delete(phone);
  }
}
function sameCode(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
