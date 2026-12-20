import { Role } from "../security/Principal";
// Accounts (owner: Md. Tanzimul Islam). Farmers log in with their phone number (OTP), not a password.
// Week 16: officers may also have a work email and a linked Google account id (googleSub).
export interface Account { userId: string; phone: string; name: string; role: Exclude<Role, "edge">; farmId?: string; email?: string; googleSub?: string; }
export interface AccountRepository {
  findByPhone(phone: string): Account | undefined;
  findByEmail(email: string): Account | undefined;
  findByGoogleSub(sub: string): Account | undefined;
  save(a: Account): void;
}
export class InMemoryAccountRepository implements AccountRepository {
  private readonly byId = new Map<string, Account>();   // keyed by userId (Week 16: officers may have no phone login)
  private all(): Account[] { return [...this.byId.values()]; }
  findByPhone(phone: string): Account | undefined { return this.all().find((a) => a.phone === phone); }
  findByEmail(email: string): Account | undefined { const e = email.toLowerCase(); return this.all().find((a) => a.email?.toLowerCase() === e); }
  findByGoogleSub(sub: string): Account | undefined { return this.all().find((a) => a.googleSub === sub); }
  save(a: Account): void { this.byId.set(a.userId, a); }
}
