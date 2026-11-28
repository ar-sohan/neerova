import { Money } from "../shared/Money";
import { CircuitBreaker } from "../resilience/CircuitBreaker";
import { retry } from "../resilience/retry";
import { Bulkhead } from "../resilience/Bulkhead";
import { withTimeout } from "../resilience/timeout";
import { PaymentGateway, PaymentResult } from "./PaymentGateway";
// Decorator + circuit breaker + retry around bKash. Retries are safe because every charge carries an
// idempotency key (Week 1). When bKash is down the breaker fails fast instead of piling up requests.
export class ResilientPaymentGateway implements PaymentGateway {
  readonly name: string;
  // Week 8: + bulkhead and timeout. Order: bulkhead -> breaker -> timeout -> retry -> bKash.
  constructor(private readonly inner: PaymentGateway, private readonly breaker: CircuitBreaker, private readonly attempts = 3, private readonly timeoutMs = 2000, private readonly bulkhead?: Bulkhead) { this.name = `resilient(${inner.name})`; }
  private guard<T>(op: () => Promise<T>): Promise<T> {
    const core = () => this.breaker.execute(() => withTimeout(() => retry(op, { attempts: this.attempts, baseDelayMs: 5 }), this.timeoutMs));
    return this.bulkhead ? this.bulkhead.execute(core) : core();
  }
  charge(amount: Money, idempotencyKey: string): Promise<PaymentResult> { return this.guard(() => this.inner.charge(amount, idempotencyKey)); }
  refund(reference: string): Promise<PaymentResult> { return this.guard(() => this.inner.refund(reference)); }
}
