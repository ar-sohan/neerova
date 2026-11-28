import { Money } from "../shared/Money";
import { Logger } from "../shared/types";
import { PaymentGateway, PaymentResult } from "./PaymentGateway";
// Subscription billing. The idempotency key is farm + billing month, so a retried request in the
// same month can never double-charge a farmer (reliability).
export class PaymentService {
  constructor(private readonly gateway: PaymentGateway, private readonly logger: Logger) {}
  async chargeSubscription(farmId: string, month: string, amount: Money): Promise<PaymentResult> {
    const result = await this.gateway.charge(amount, `sub-${farmId}-${month}`);
    this.logger.info("payment.subscription", { farmId, month, gateway: this.gateway.name, success: result.success });
    return result;
  }
}
