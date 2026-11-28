// SINGLETON (Week 3, owner: Adnan Akib). Exactly ONE connection pool per process.
// Why: RDS db.t3.micro allows ~100 connections. If every repository opened its own 20-connection pool,
// 6 repositories × 20 = 120 would exceed the limit. A single shared pool caps the whole process.
// Mechanics: private constructor + private static instance + public static getInstance().
// This is one of the few legitimate Singletons (a pool, not shared business state) — see ADR-003.
export interface PoolConfig { maxConnections: number; }
export interface Connection { readonly id: number; query(sql: string): string; }

export class PoolExhaustedError extends Error {
  constructor(max: number) { super(`DatabasePool exhausted (${max} connections in use)`); this.name = "PoolExhaustedError"; }
}
export class DatabasePool {
  private static instance: DatabasePool | null = null;
  private readonly free: Connection[] = [];
  private inUse = 0;
  private created = 0;
  private constructor(private readonly config: PoolConfig) {}

  static getInstance(config: PoolConfig = { maxConnections: 20 }): DatabasePool {
    if (DatabasePool.instance === null) DatabasePool.instance = new DatabasePool(config);
    return DatabasePool.instance;
  }
  /** Test-only escape hatch: Singletons hold global state, so tests must be able to reset it. */
  static resetForTests(): void { DatabasePool.instance = null; }

  acquire(): Connection {
    if (this.free.length) { this.inUse++; return this.free.pop()!; }
    if (this.created >= this.config.maxConnections) throw new PoolExhaustedError(this.config.maxConnections);
    const id = ++this.created;
    this.inUse++;
    return { id, query: (sql: string) => `conn#${id}: ${sql}` };
  }
  release(conn: Connection): void { this.inUse--; this.free.push(conn); }
  stats(): { max: number; created: number; inUse: number } { return { max: this.config.maxConnections, created: this.created, inUse: this.inUse }; }
}
