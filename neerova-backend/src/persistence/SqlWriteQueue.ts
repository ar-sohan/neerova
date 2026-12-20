import { Logger } from "../shared/types";
import { SqlStatement, TransactionalSql } from "./SqlClient";
// WRITE QUEUE (Week 15). Neerova's repository ports are synchronous (`save(plan): void`), because the
// domain was designed before the database existed. Rather than rewrite every use case, each durable
// repository keeps its in-memory working set AND enqueues the matching SQL statement here.
//
// The queue collects statements that arrive in the same tick and commits them together in ONE
// transaction. That is what makes the transactional outbox work: when a use case saves a plan and then
// publishes its event, the plan row and the outbox row land in the same batch, so they commit together
// or not at all (ADR-022).
//
// flush() resolves only after everything enqueued so far is COMMITTED. Event publication awaits it,
// so a plan decision is durable before the HTTP response says "approved" (ADR-021).
// If the database is down, the failed batch is kept at the front of the queue and retried with
// backoff; flush() rejects so the caller (and the farmer's app) sees an error instead of a false "saved".
export interface WriteQueueStats { pending: number; committedBatches: number; committedStatements: number; failures: number; lastError?: string; }

export class SqlWriteQueue {
  private pending: SqlStatement[] = [];
  private chain: Promise<void> = Promise.resolve();
  private scheduled = false;
  private retryTimer?: NodeJS.Timeout;
  private readonly s: WriteQueueStats = { pending: 0, committedBatches: 0, committedStatements: 0, failures: 0 };

  constructor(private readonly db: TransactionalSql, readonly name: string, private readonly logger?: Logger,
    private readonly retryDelayMs = 1000) {}

  enqueue(statement: SqlStatement): void {
    this.pending.push(statement);
    if (!this.scheduled) {
      this.scheduled = true;
      setImmediate(() => { this.scheduled = false; this.chain = this.chain.then(() => this.drain()).catch(() => undefined); });
    }
  }

  /** Commit everything enqueued so far. Rejects if the database refused the batch. */
  async flush(): Promise<void> {
    let failure: unknown;
    this.chain = this.chain.then(() => this.drain()).catch((err) => { failure = err; });
    await this.chain;
    if (failure) throw failure;
  }

  stats(): WriteQueueStats { return { ...this.s, pending: this.pending.length }; }

  private async drain(): Promise<void> {
    if (this.pending.length === 0) return;
    const batch = this.pending.splice(0);
    try {
      await this.db.transaction(async (tx) => { for (const st of batch) await tx.query(st.sql, st.params); });
      this.s.committedBatches++; this.s.committedStatements += batch.length;
    } catch (err) {
      this.pending.unshift(...batch);           // keep order: the failed batch goes first next time
      this.s.failures++; this.s.lastError = err instanceof Error ? err.message : String(err);
      this.logger?.error("db.write_failed", { queue: this.name, statements: batch.length, error: this.s.lastError });
      this.scheduleRetry();
      throw err;
    }
  }

  private scheduleRetry(): void {
    if (this.retryTimer) return;
    this.retryTimer = setTimeout(() => { this.retryTimer = undefined; this.chain = this.chain.then(() => this.drain()).catch(() => undefined); }, this.retryDelayMs);
    this.retryTimer.unref();                    // never keep the process alive just to retry
  }
}
