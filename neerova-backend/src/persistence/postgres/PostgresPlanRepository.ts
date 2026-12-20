import { AerationPlan, PlanSnapshot } from "../../planning/AerationPlan";
import { PlanRepository } from "../../planning/PlanRepository";
import { InMemoryPlanRepository } from "../../planning/InMemoryPlanRepository";
import { SqlClient } from "../SqlClient";
import { SqlWriteQueue } from "../SqlWriteQueue";
// PostgreSQL adapter for the PlanRepository port (Week 15, ADR-021). Plans are CP data (ADR-000):
// they must survive restarts and never be half-written.
// Reads are served from the in-memory working set (loaded at start-up); every save() also enqueues an
// UPSERT that the write queue commits — together with the plan's outbox event — in one transaction.
export class PostgresPlanRepository implements PlanRepository {
  private constructor(private readonly memory: InMemoryPlanRepository, private readonly queue: SqlWriteQueue) {}

  /** Loads recent plans into memory and returns a repository ready to use. */
  static async load(db: SqlClient, queue: SqlWriteQueue, sinceDays = 60): Promise<PostgresPlanRepository> {
    const memory = new InMemoryPlanRepository();
    const { rows } = await db.query<PlanRow>(
      `SELECT id, pond_id, proposed_by, status, slots, energy_kwh, cost_amount, cost_currency, notes, confirmed_by, created_at
         FROM plans WHERE created_at > now() - ($1::int * interval '1 day') ORDER BY created_at`, [sinceDays]);
    for (const r of rows) memory.save(AerationPlan.restore(fromRow(r)));
    return new PostgresPlanRepository(memory, queue);
  }

  save(plan: AerationPlan): void {
    this.memory.save(plan);
    const s = plan.toSnapshot();
    this.queue.enqueue({ sql: `
      INSERT INTO plans (id, pond_id, proposed_by, status, slots, energy_kwh, cost_amount, cost_currency, notes, confirmed_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9::jsonb, $10, $11, now())
      ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, slots = EXCLUDED.slots, energy_kwh = EXCLUDED.energy_kwh,
        cost_amount = EXCLUDED.cost_amount, cost_currency = EXCLUDED.cost_currency, notes = EXCLUDED.notes,
        confirmed_by = EXCLUDED.confirmed_by, updated_at = now()`,
      params: [s.id, s.pondId, s.proposedBy, s.status, JSON.stringify(s.slots), s.energyKwh, s.cost?.amount ?? null, s.cost?.currency ?? null,
        JSON.stringify(s.notes), s.confirmedBy ?? null, s.createdAt] });
  }
  findById(id: string): AerationPlan | undefined { return this.memory.findById(id); }
  findByPond(pondId: string): AerationPlan[] { return this.memory.findByPond(pondId); }
}

interface PlanRow {
  id: string; pond_id: string; proposed_by: string; status: PlanSnapshot["status"]; slots: PlanSnapshot["slots"]; energy_kwh: number;
  cost_amount: string | null; cost_currency: string | null; notes: string[]; confirmed_by: string | null; created_at: Date;
}
function fromRow(r: PlanRow): PlanSnapshot {
  return { id: r.id, pondId: r.pond_id, proposedBy: r.proposed_by, status: r.status, slots: r.slots, energyKwh: Number(r.energy_kwh),
    cost: r.cost_amount !== null && r.cost_currency !== null ? { amount: Number(r.cost_amount), currency: r.cost_currency } : undefined,
    notes: r.notes, confirmedBy: r.confirmed_by ?? undefined, createdAt: new Date(r.created_at).toISOString() };
}
