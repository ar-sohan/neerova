import { Money } from "../shared/Money";
import { PaymentGateway, PaymentResult } from "./PaymentGateway";
// IDEMPOTENCY THAT SURVIVES RESTARTS (Week 15). The bKash stand-in remembered keys in memory, so after
// a restart a retried "sub-farm_01-2026-12" would have charged the farmer AGAIN. This decorator checks
// a durable store first: a key that already has a result returns that result, without calling bKash.
// The store is a port: InMemoryPaymentStore for tests and demos, PostgresPaymentStore in production.
export interface StoredPayment { key: string; gateway: string; amount: Money; result: PaymentResult; }
export interface PaymentStore {
  find(key: string): Promise<PaymentResult | undefined>;
  /** Saves the result; returns the result that is now stored (the earlier one if another call won the race). */
  save(p: StoredPayment): Promise<PaymentResult>;
}
export class InMemoryPaymentStore implements PaymentStore {
  private readonly byKey = new Map<string, StoredPayment>();
  async find(key: string): Promise<PaymentResult | undefined> { return this.byKey.get(key)?.result; }
  async save(p: StoredPayment): Promise<PaymentResult> {
    const prior = this.byKey.get(p.key);
    if (prior) return prior.result;
    this.byKey.set(p.key, p); return p.result;
  }
  size(): number { return this.byKey.size; }
}
export class IdempotentPaymentGateway implements PaymentGateway {
  readonly name: string;
  constructor(private readonly inner: PaymentGateway, private readonly store: PaymentStore) { this.name = `idempotent(${inner.name})`; }
  async charge(amount: Money, idempotencyKey: string): Promise<PaymentResult> {
    const prior = await this.store.find(idempotencyKey);
    if (prior) return prior;
    const result = await this.inner.charge(amount, idempotencyKey);
    if (!result.success) return result;              // failed attempts are not remembered: the farmer may try again
    return this.store.save({ key: idempotencyKey, gateway: this.inner.name, amount, result });
  }
  refund(reference: string): Promise<PaymentResult> { return this.inner.refund(reference); }
}
