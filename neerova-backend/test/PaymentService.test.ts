import { test } from "node:test"; import assert from "node:assert/strict";
import { PaymentService } from "../src/payments/PaymentService";
import { PaymentGateway, PaymentResult } from "../src/payments/PaymentGateway";
import { BkashGateway } from "../src/payments/BkashGateway";
import { Money } from "../src/shared/Money";
import { silentLogger } from "./support/fixtures";
test("DIP: PaymentService works with any gateway (a test double here)", async () => {
  const calls: string[] = [];
  const fake: PaymentGateway = { name: "fake",
    async charge(_a: Money, key: string): Promise<PaymentResult> { calls.push(key); return { success: true, reference: "X" }; },
    async refund(r: string): Promise<PaymentResult> { return { success: true, reference: r }; } };
  await new PaymentService(fake, silentLogger).chargeSubscription("farm_01", "2026-12", Money.of(499));
  assert.deepEqual(calls, ["sub-farm_01-2026-12"]);
});
test("bKash charge is idempotent per farm and month", async () => {
  const svc = new PaymentService(new BkashGateway(), silentLogger);
  const a = await svc.chargeSubscription("farm_01", "2026-12", Money.of(499));
  const b = await svc.chargeSubscription("farm_01", "2026-12", Money.of(499));
  assert.equal(a.reference, b.reference);
});
