import { Money } from "../shared/Money";
import { PaymentGateway, PaymentResult } from "./PaymentGateway";
// A second wallet, added without touching PaymentService (OCP).
export class NagadGateway implements PaymentGateway {
  readonly name = "nagad";
  async charge(amount: Money, idempotencyKey: string): Promise<PaymentResult> {
    return { success: true, reference: `NG-${idempotencyKey}`, message: `charged ${amount.toString()}` };
  }
  async refund(reference: string): Promise<PaymentResult> { return { success: true, reference: `RF-${reference}` }; }
}
