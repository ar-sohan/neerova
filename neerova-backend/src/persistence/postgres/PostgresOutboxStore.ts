import { OutboxMessage, OutboxStore } from "../../messaging/Outbox";
import { SqlClient } from "../SqlClient";
import { SqlWriteQueue } from "../SqlWriteQueue";
// The outbox table, written through the SAME write queue as plans: an event and the plan it describes
// share one transaction (ADR-022).
export class PostgresOutboxStore implements OutboxStore {
  constructor(private readonly db: SqlClient, private readonly queue: SqlWriteQueue) {}
  add(m: OutboxMessage): void {
    this.queue.enqueue({ sql: "INSERT INTO outbox (id, topic, payload) VALUES ($1, $2, $3::jsonb)", params: [m.id, m.topic, JSON.stringify(m.payload)] });
  }
  commit(): Promise<void> { return this.queue.flush(); }
  markDispatched(id: string): void {
    this.queue.enqueue({ sql: "UPDATE outbox SET dispatched_at = now() WHERE id = $1", params: [id] });
  }
  async pending(limit: number): Promise<OutboxMessage[]> {
    const { rows } = await this.db.query<{ id: string; topic: string; payload: unknown }>(
      "SELECT id, topic, payload FROM outbox WHERE dispatched_at IS NULL ORDER BY created_at LIMIT $1", [limit]);
    return rows;
  }
}
