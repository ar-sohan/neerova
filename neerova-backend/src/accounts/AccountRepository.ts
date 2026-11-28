import { Role } from "../security/Principal";
// Accounts (owner: Md. Tanzimul Islam). Farmers log in with their phone number (OTP), not a password.
export interface Account { userId: string; phone: string; name: string; role: Exclude<Role, "edge">; farmId?: string; }
export interface AccountRepository { findByPhone(phone: string): Account | undefined; save(a: Account): void; }
export class InMemoryAccountRepository implements AccountRepository {
  private readonly byPhone = new Map<string, Account>();
  findByPhone(phone: string): Account | undefined { return this.byPhone.get(phone); }
  save(a: Account): void { this.byPhone.set(a.phone, a); }
}
