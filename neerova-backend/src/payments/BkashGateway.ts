import { Money } from "../shared/Money";
import { PaymentGateway, PaymentResult } from "./PaymentGateway";
// Stand-in for bKash Tokenized Checkout. Idempotent: the same key never charges twice.
export class BkashGateway implements PaymentGateway {
  readonly name = "bkash";
  private readonly seen = new Map<string, PaymentResult>();
  private n = 0;
  async charge(amount: Money, idempotencyKey: string): Promise<PaymentResult> {
    const prior = this.seen.get(idempotencyKey);
    if (prior) return prior;
    const result = { success: true, reference: `BK-${++this.n}-${idempotencyKey}`, message: `charged ${amount.toString()}` };
    this.seen.set(idempotencyKey, result);
    return result;
  }
  async refund(reference: string): Promise<PaymentResult> { return { success: true, reference: `RF-${reference}` }; }
}
