// PERSISTENCE PORT (Week 15). The rest of Neerova talks to a database only through these two small
// interfaces, never through the `pg` library directly. PostgreSQL is one adapter (PgSqlClient);
// tests can pass a fake. This is the Dependency Inversion Principle again, one layer further down.
export interface SqlResult<R> { rows: R[]; rowCount: number | null; }

export interface SqlClient {
  /** Runs one statement. Always use $1, $2 … placeholders for values, never string concatenation (SQL injection). */
  query<R = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<SqlResult<R>>;
}

export interface TransactionalSql extends SqlClient {
  /** Runs `work` inside BEGIN … COMMIT; any thrown error rolls the whole transaction back. */
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface SqlStatement { sql: string; params: unknown[]; }
