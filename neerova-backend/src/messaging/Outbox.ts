import { randomUUID } from "crypto";
import { Logger } from "../shared/types";
import { EventBroker } from "./EventBroker";
// TRANSACTIONAL OUTBOX (Week 15, ADR-022). The weakness Part 7 of the book named: with an in-memory
// broker, if the process crashes after a plan is saved but before its event is delivered, the ledger
// and the farmer alert never hear about it.
//
// The fix, in three steps for every publish:
//   1. write the event into the `outbox` table, in the SAME transaction as the plan row (same write queue);
//   2. once committed, deliver it to the in-process subscribers (ledger, alerts, metrics …);
//   3. mark it dispatched.
// At start-up `replayPending()` delivers anything stuck between 1 and 3. Delivery is therefore
// AT-LEAST-ONCE: a subscriber may, rarely, see an event twice, so subscribers should tolerate that.
export interface OutboxMessage { id: string; topic: string; payload: unknown; }
export interface OutboxStore {
  /** Record a message; it becomes durable at the next commit(). */
  add(message: OutboxMessage): void;
  /** Make everything added so far durable (resolves after COMMIT). */
  commit(): Promise<void>;
  markDispatched(id: string): void;
  pending(limit: number): Promise<OutboxMessage[]>;
}

export class InMemoryOutboxStore implements OutboxStore {
  readonly rows = new Map<string, OutboxMessage & { dispatched: boolean }>();
  commits = 0;
  add(m: OutboxMessage): void { this.rows.set(m.id, { ...m, dispatched: false }); }
  async commit(): Promise<void> { this.commits++; }
  markDispatched(id: string): void { const r = this.rows.get(id); if (r) r.dispatched = true; }
  async pending(limit: number): Promise<OutboxMessage[]> {
    return [...this.rows.values()].filter((r) => !r.dispatched).slice(0, limit).map(({ id, topic, payload }) => ({ id, topic, payload }));
  }
}

export class OutboxEventBroker extends EventBroker {
  constructor(private readonly store: OutboxStore, private readonly log?: Logger, private readonly newId: () => string = randomUUID) { super(log); }

  async publish<T>(topic: string, payload: T): Promise<void> {
    const id = this.newId();
    this.store.add({ id, topic, payload });
    await this.store.commit();                 // the event (and the plan saved just before it) is now durable
    await super.publish(topic, payload);       // deliver to subscribers; their failures are isolated by EventBroker
    this.store.markDispatched(id);
  }

  /** Deliver events that were committed but never marked dispatched (e.g. the process crashed). */
  async replayPending(limit = 500): Promise<number> {
    const stuck = await this.store.pending(limit);
    for (const m of stuck) {
      await super.publish(m.topic, m.payload);
      this.store.markDispatched(m.id);
    }
    if (stuck.length) { this.log?.warn("outbox.replayed", { count: stuck.length }); await this.store.commit(); }
    return stuck.length;
  }
}
