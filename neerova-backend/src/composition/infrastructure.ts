import { AppConfig } from "../shared/config";
import { Clock, Logger } from "../shared/types";
import { PlanRepository } from "../planning/PlanRepository";
import { ReadingRepository } from "../monitoring/ReadingRepository";
import { HashChain } from "../ledger/HashChain";
import { PaymentStore } from "../payments/IdempotentPaymentGateway";
import { OutboxStore } from "../messaging/Outbox";
import { KeyValueStore } from "../persistence/KeyValueStore";
import { TransactionalSql } from "../persistence/SqlClient";
import { SqlWriteQueue, WriteQueueStats } from "../persistence/SqlWriteQueue";
import { migrate } from "../persistence/migrations";
import { PgSqlClient } from "../persistence/postgres/PgSqlClient";
import { PostgresPlanRepository } from "../persistence/postgres/PostgresPlanRepository";
import { PostgresReadingRepository } from "../persistence/postgres/PostgresReadingRepository";
import { PostgresLedgerStore } from "../persistence/postgres/PostgresLedgerStore";
import { PostgresPaymentStore } from "../persistence/postgres/PostgresPaymentStore";
import { PostgresOutboxStore } from "../persistence/postgres/PostgresOutboxStore";
import { RedisKeyValueStore } from "../persistence/redis/RedisKeyValueStore";
import { SharedLatestReadings } from "../persistence/SharedLatestReadings";
import { VectorIndex } from "../ai/VectorIndex";
import { PgVectorIndex } from "../persistence/postgres/PgVectorIndex";

// INFRASTRUCTURE WIRING (Week 15). The composition root's second half: the slow, asynchronous work of
// connecting to PostgreSQL and Redis, running migrations and loading state, done ONCE before the
// synchronous object graph is built. Without DATABASE_URL / REDIS_URL nothing here runs and Neerova
// behaves exactly as in Weeks 1-14 (in memory), so tests and demos need no database.
export interface InfrastructureAdapters {
  storage: string;                                       // "memory", "postgres", "postgres+redis", "redis"
  planRepo?: PlanRepository;
  ledgerChain?: HashChain;
  paymentStore?: PaymentStore;
  outbox?: OutboxStore;
  kv?: KeyValueStore;
  vectorIndex?: VectorIndex;                             // W16: pgvector, when NEEROVA_PGVECTOR=on
  /** Wraps the in-memory reading store with the durable/shared layers. */
  wrapReadings?: (inner: ReadingRepository) => ReadingRepository;
  /** Loads stored readings back into the in-memory store after the container exists. */
  hydrateReadings?: (inner: ReadingRepository) => Promise<number>;
  queueStats?: () => Record<string, WriteQueueStats>;
  close(): Promise<void>;
}

export async function connectInfrastructure(config: AppConfig, clock: Clock, logger: Logger): Promise<InfrastructureAdapters> {
  if (!config.databaseUrl && !config.redisUrl) return { storage: "memory", close: async () => undefined };

  let db: TransactionalSql | undefined;
  let planQueue: SqlWriteQueue | undefined, readingQueue: SqlWriteQueue | undefined;
  const adapters: InfrastructureAdapters = { storage: "", close: async () => undefined };
  const parts: string[] = [];

  if (config.databaseUrl) {
    db = PgSqlClient.fromUrl(config.databaseUrl, config.dbPoolMax);
    const applied = await migrate(db);
    logger.info("db.migrated", { applied });
    planQueue = new SqlWriteQueue(db, "plans", logger);       // plans + outbox + ledger share one queue (one transaction)
    readingQueue = new SqlWriteQueue(db, "readings", logger);
    adapters.planRepo = await PostgresPlanRepository.load(db, planQueue);
    adapters.ledgerChain = await PostgresLedgerStore.loadChain(db, planQueue, clock);
    adapters.paymentStore = new PostgresPaymentStore(db);
    adapters.outbox = new PostgresOutboxStore(db, planQueue);
    if (config.pgvector) {
      const index = new PgVectorIndex(db, config.embeddingDimensions);
      await index.ensureSchema();
      adapters.vectorIndex = index;
    }
    parts.push(config.pgvector ? "postgres(pgvector)" : "postgres");
  }
  if (config.redisUrl) {
    adapters.kv = await RedisKeyValueStore.connect(config.redisUrl, (err) => logger.warn("redis.error", { error: err.message }));
    parts.push("redis");
  }

  const kv = adapters.kv, rq = readingQueue, database = db;
  adapters.wrapReadings = (inner) => {
    let r = inner;
    if (kv) r = new SharedLatestReadings(r, kv, config.latestReadingTtlMs, logger);
    if (database && rq) r = new PostgresReadingRepository(r, rq);
    return r;
  };
  adapters.hydrateReadings = async (inner) => {
    let n = 0;
    if (database) n += await PostgresReadingRepository.hydrate(database, inner);
    if (kv) n += await SharedLatestReadings.hydrate(kv, inner);
    return n;
  };
  adapters.queueStats = () => ({ ...(planQueue ? { plans: planQueue.stats() } : {}), ...(readingQueue ? { readings: readingQueue.stats() } : {}) });
  adapters.storage = parts.join("+");
  adapters.close = async () => {
    await planQueue?.flush().catch((e) => logger.error("db.flush_failed", { queue: "plans", error: String(e) }));
    await readingQueue?.flush().catch((e) => logger.error("db.flush_failed", { queue: "readings", error: String(e) }));
    await db?.close();
    if (kv instanceof RedisKeyValueStore) await kv.close();
  };
  logger.info("storage.connected", { storage: adapters.storage });
  return adapters;
}
