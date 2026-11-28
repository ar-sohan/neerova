import { randomInt } from "crypto";
import { Clock } from "../shared/types";
import { AlertChannel } from "../alerts/AlertChannel";
import { AccountRepository } from "./AccountRepository";
import { JwtService } from "../security/JwtService";
import { NotFoundError, ValidationError, AppError } from "../shared/errors";
// Phone OTP login (Week 9): request -> 6-digit code by SMS (5-minute TTL, 3 attempts) -> verify -> JWT.
export class UnauthorizedError extends AppError { constructor(m: string) { super(m, 401, "UNAUTHORIZED"); } }
export class OtpService {
  private readonly pending = new Map<string, { code: string; expiresAt: number; attempts: number }>();
  constructor(
    private readonly accounts: AccountRepository, private readonly sms: AlertChannel, private readonly jwt: JwtService,
    private readonly clock: Clock, private readonly generate: () => string = () => String(randomInt(0, 1_000_000)).padStart(6, "0"),
    private readonly ttlMs = 5 * 60_000, private readonly maxAttempts = 3,
  ) {}
  async request(phone: string): Promise<{ sent: true }> {
    if (!this.accounts.findByPhone(phone)) throw new NotFoundError("No Neerova account for this phone number");
    const code = this.generate();
    this.pending.set(phone, { code, expiresAt: this.clock.now().getTime() + this.ttlMs, attempts: 0 });
    await this.sms.send(phone, `Your Neerova login code is ${code}. It expires in 5 minutes.`);
    return { sent: true };
  }
  verify(phone: string, code: string): { token: string; role: string; farmId?: string } {
    if (!/^\d{6}$/.test(code)) throw new ValidationError("code must be 6 digits");
    const p = this.pending.get(phone);
    if (!p || p.expiresAt <= this.clock.now().getTime()) { this.pending.delete(phone); throw new UnauthorizedError("code expired or not requested"); }
    if (++p.attempts > this.maxAttempts) { this.pending.delete(phone); throw new UnauthorizedError("too many attempts"); }
    if (p.code !== code) throw new UnauthorizedError("wrong code");
    this.pending.delete(phone);
    const a = this.accounts.findByPhone(phone)!;
    return { token: this.jwt.sign({ sub: a.userId, role: a.role, farmId: a.farmId }), role: a.role, farmId: a.farmId };
  }
}
