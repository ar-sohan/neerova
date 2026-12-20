import { Doc } from "./Rag";
import { Embedder, cosine } from "./Embeddings";
// VECTOR INDEX + SEMANTIC RETRIEVER (Week 16, ADR-025).
// The index stores each knowledge-base passage with its vector and finds the nearest ones to a query
// vector. InMemoryVectorIndex scans every vector (fine for hundreds of passages); PgVectorIndex lets
// PostgreSQL's pgvector extension do the same search inside the database for larger knowledge bases.
export interface ScoredDoc { doc: Doc; score: number; }
export interface VectorIndex {
  upsert(items: { doc: Doc; vector: number[] }[]): Promise<void>;
  search(vector: number[], k: number): Promise<ScoredDoc[]>;
  size(): Promise<number>;
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly items = new Map<string, { doc: Doc; vector: number[] }>();
  async upsert(items: { doc: Doc; vector: number[] }[]): Promise<void> { for (const i of items) this.items.set(i.doc.id, i); }
  async search(vector: number[], k: number): Promise<ScoredDoc[]> {
    return [...this.items.values()].map((i) => ({ doc: i.doc, score: cosine(vector, i.vector) }))
      .sort((a, b) => b.score - a.score).slice(0, k);
  }
  async size(): Promise<number> { return this.items.size; }
}

/**
 * Embeds the knowledge base once (index()), then answers topK(query) with the most similar passages.
 * Passages below `minScore` are dropped, so an off-topic question ("recommend a cricket bat") still
 * retrieves nothing and the advisor escalates instead of guessing (the Week 11 rule).
 */
export class SemanticRetriever {
  private indexed = false;
  private readonly ids: Set<string>;
  /** Several retrievers (one per advisor specialist) may share ONE index; each only returns its own docs. */
  constructor(private readonly docs: Doc[], private readonly embedder: Embedder, private readonly index: VectorIndex = new InMemoryVectorIndex(),
    private readonly minScore = 0.2) { this.ids = new Set(docs.map((d) => d.id)); }
  async indexDocs(): Promise<void> {
    const vectors = await this.embedder.embed(this.docs.map((d) => `${d.topic}. ${d.text}`));
    await this.index.upsert(this.docs.map((doc, i) => ({ doc, vector: vectors[i] })));
    this.indexed = true;
  }
  async topK(query: string, k = 2): Promise<Doc[]> {
    if (!this.indexed) await this.indexDocs();
    const [q] = await this.embedder.embed([query]);
    const hits = await this.index.search(q, k * 5);       // over-fetch, then keep only this retriever's docs
    return hits.filter((s) => this.ids.has(s.doc.id) && s.score >= this.minScore).slice(0, k).map((s) => s.doc);
  }
  size(): number { return this.docs.length; }
}
