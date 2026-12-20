import { PaymentResult } from "../../payments/PaymentGateway";
import { PaymentStore, StoredPayment } from "../../payments/IdempotentPaymentGateway";
import { SqlClient } from "../SqlClient";
// Payments are money: CP data, written straight through (not via the write queue). The primary key on
// idempotency_key makes the database itself refuse a second charge record for the same farm and month,
// even if two API instances race.
export class PostgresPaymentStore implements PaymentStore {
  constructor(private readonly db: SqlClient) {}
  async find(key: string): Promise<PaymentResult | undefined> {
    const { rows } = await this.db.query<PaymentRow>("SELECT success, reference, message FROM payments WHERE idempotency_key = $1", [key]);
    return rows[0] && toResult(rows[0]);
  }
  async save(p: StoredPayment): Promise<PaymentResult> {
    await this.db.query(
      `INSERT INTO payments (idempotency_key, gateway, amount, currency, success, reference, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (idempotency_key) DO NOTHING`,
      [p.key, p.gateway, p.amount.amount, p.amount.currency, p.result.success, p.result.reference, p.result.message ?? null]);
    return (await this.find(p.key)) ?? p.result;
  }
}
interface PaymentRow { success: boolean; reference: string; message: string | null; }
function toResult(r: PaymentRow): PaymentResult { return { success: r.success, reference: r.reference, message: r.message ?? undefined }; }
