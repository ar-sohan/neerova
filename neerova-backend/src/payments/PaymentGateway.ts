import { Money } from "../shared/Money";
// DIP + OCP (owner: Md. Tanzimul Islam). PaymentService depends on this abstraction, never on bKash.
// Adding Nagad or a card gateway = one new class; PaymentService is not edited.
export interface PaymentResult { success: boolean; reference: string; message?: string; }
export interface PaymentGateway {
  readonly name: string;
  charge(amount: Money, idempotencyKey: string): Promise<PaymentResult>;
  refund(reference: string): Promise<PaymentResult>;
}
