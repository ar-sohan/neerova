// RAG (Week 11). Retrieve the most relevant knowledge-base passages first, then answer GROUNDED in
// them and cite the sources. The knowledge base can be edited by an extension officer without
// retraining anything. Retriever below is keyword overlap; Week 16 adds SemanticRetriever (embeddings,
// optionally stored in pgvector) behind the same DocRetriever port.
export interface Doc { id: string; topic: string; text: string; }
const STOP = new Set(["the", "a", "an", "is", "are", "my", "i", "me", "you", "your", "to", "of", "and", "or", "in", "on", "what", "how", "much", "many", "do", "should", "when", "for", "it", "at", "be", "can", "with", "this", "that", "from", "by", "as", "if", "any", "will", "not"]);
function tokens(s: string): string[] { return (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP.has(t)); }
export class Retriever implements DocRetriever {
  constructor(private readonly docs: Doc[]) {}
  topK(query: string, k = 2): Doc[] {
    const q = new Set(tokens(query));
    return this.docs.map((d) => ({ d, score: tokens(d.text + " " + d.topic).filter((t) => q.has(t)).length }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, k).map((x) => x.d);
  }
  size(): number { return this.docs.length; }
}
/** Week 16: anything that can find relevant passages, synchronously (keywords) or not (embeddings). */
export interface DocRetriever { topK(query: string, k?: number): Doc[] | Promise<Doc[]>; size(): number; }
export type Answerer = (query: string, context: Doc[]) => string;
export const groundedAnswerer: Answerer = (_q, ctx) => (ctx.length ? ctx.map((d) => d.text).join(" ") : "");
export class RagPipeline {
  constructor(private readonly retriever: DocRetriever, private readonly answerer: Answerer = groundedAnswerer) {}
  async answer(query: string): Promise<{ answer: string; sources: string[] }> {
    const ctx = await this.retriever.topK(query);
    return { answer: this.answerer(query, ctx), sources: ctx.map((d) => d.id) };
  }
}
