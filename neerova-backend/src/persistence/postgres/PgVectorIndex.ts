import { Doc } from "../../ai/Rag";
import { ScoredDoc, VectorIndex } from "../../ai/VectorIndex";
import { SqlClient } from "../SqlClient";
// pgvector adapter for the VectorIndex port (Week 16, ADR-025). pgvector adds a `vector(n)` column type
// and distance operators to PostgreSQL; `<=>` is COSINE DISTANCE (0 = identical, so similarity = 1 − distance).
// The extension must be available on the server (the docker-compose and CI images include it);
// ensureSchema() fails with a clear message if it is not.
export class PgVectorIndex implements VectorIndex {
  constructor(private readonly db: SqlClient, private readonly dimensions: number, private readonly table = "advisor_docs") {
    if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new Error("invalid table name");   // it is put into SQL text below
  }
  async ensureSchema(): Promise<void> {
    try { await this.db.query("CREATE EXTENSION IF NOT EXISTS vector"); }
    catch (err) { throw new Error(`pgvector is not installed on this PostgreSQL server: ${err instanceof Error ? err.message : String(err)}`); }
    await this.db.query(`CREATE TABLE IF NOT EXISTS ${this.table} (
      id TEXT PRIMARY KEY, topic TEXT NOT NULL, text TEXT NOT NULL, embedding vector(${this.dimensions}) NOT NULL)`);
  }
  async upsert(items: { doc: Doc; vector: number[] }[]): Promise<void> {
    for (const { doc, vector } of items) {
      await this.db.query(`INSERT INTO ${this.table} (id, topic, text, embedding) VALUES ($1, $2, $3, $4::vector)
        ON CONFLICT (id) DO UPDATE SET topic = EXCLUDED.topic, text = EXCLUDED.text, embedding = EXCLUDED.embedding`,
        [doc.id, doc.topic, doc.text, toVectorLiteral(vector)]);
    }
  }
  async search(vector: number[], k: number): Promise<ScoredDoc[]> {
    const { rows } = await this.db.query<{ id: string; topic: string; text: string; score: number }>(
      `SELECT id, topic, text, 1 - (embedding <=> $1::vector) AS score FROM ${this.table} ORDER BY embedding <=> $1::vector LIMIT $2`,
      [toVectorLiteral(vector), k]);
    return rows.map((r) => ({ doc: { id: r.id, topic: r.topic, text: r.text }, score: Number(r.score) }));
  }
  async size(): Promise<number> {
    const { rows } = await this.db.query<{ n: string }>(`SELECT count(*) AS n FROM ${this.table}`);
    return Number(rows[0]?.n ?? 0);
  }
}
/** pgvector's text format: '[0.1,0.2,0.3]'. */
export function toVectorLiteral(v: number[]): string {
  if (v.some((x) => !Number.isFinite(x))) throw new Error("vector contains a non-finite number");
  return `[${v.join(",")}]`;
}
