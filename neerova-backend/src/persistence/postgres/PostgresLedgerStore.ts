import { Block, HashChain } from "../../ledger/HashChain";
import { Clock } from "../../shared/types";
import { SqlClient } from "../SqlClient";
import { SqlWriteQueue } from "../SqlWriteQueue";
// The hash-chained decision ledger, stored in PostgreSQL (Week 15). Blocks are append-only rows.
// On start-up the chain is rebuilt from the table and VERIFIED: if someone edited a row by hand, the
// API still starts, but GET /ledger/verify reports the first broken block. That is the whole point
// of tamper-evidence (ADR-013).
export class PostgresLedgerStore {
  static async loadChain(db: SqlClient, queue: SqlWriteQueue, clock: Clock): Promise<HashChain> {
    const { rows } = await db.query<BlockRow>("SELECT idx, ts, data, prev_hash, hash FROM ledger_blocks ORDER BY idx");
    const blocks: Block[] = rows.map((r) => ({ index: r.idx, timestamp: Number(r.ts), data: r.data, prevHash: r.prev_hash, hash: r.hash }));
    const chain = new HashChain(clock, blocks);
    const persist = (b: Block) => queue.enqueue({ sql: "INSERT INTO ledger_blocks (idx, ts, data, prev_hash, hash) VALUES ($1, $2, $3, $4, $5)",
      params: [b.index, b.timestamp, b.data, b.prevHash, b.hash] });
    if (blocks.length === 0) persist(chain.head());      // a brand-new chain: store its genesis block too
    chain.onAppend(persist);
    return chain;
  }
}
interface BlockRow { idx: number; ts: string; data: string; prev_hash: string; hash: string; }
