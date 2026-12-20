import { Pool, PoolClient, PoolConfig } from "pg";
import { SqlClient, SqlResult, TransactionalSql } from "../SqlClient";
// The PostgreSQL adapter for the SQL port (Week 15). One `pg.Pool` per process, created once by the
// composition root: the real version of the Week 3 DatabasePool idea (ADR-003). The pool hands out
// connections, so a dusk burst of 500 plans never opens 500 database connections.
export class PgSqlClient implements TransactionalSql {
  private readonly pool: Pool;
  constructor(config: PoolConfig) {
    this.pool = new Pool(config);
    // An idle connection can be dropped by the network; log it instead of crashing the process.
    this.pool.on("error", (err) => { console.error(JSON.stringify({ level: "error", msg: "pg.idle_client_error", error: err.message })); });
  }
  static fromUrl(url: string, maxConnections = 10): PgSqlClient {
    return new PgSqlClient({ connectionString: url, max: maxConnections, idleTimeoutMillis: 30_000 });
  }
  async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<SqlResult<R>> {
    const r = await this.pool.query(sql, params);
    return { rows: r.rows as R[], rowCount: r.rowCount };
  }
  async transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    const tx: SqlClient = { query: async <R>(sql: string, params: unknown[] = []) => {
      const r = await client.query(sql, params); return { rows: r.rows as R[], rowCount: r.rowCount };
    } };
    try {
      await client.query("BEGIN");
      const result = await work(tx);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }
  stats(): { total: number; idle: number; waiting: number } {
    return { total: this.pool.totalCount, idle: this.pool.idleCount, waiting: this.pool.waitingCount };
  }
  async close(): Promise<void> { await this.pool.end(); }
}
