// RAG (Week 11). Retrieve the most relevant knowledge-base passages first, then answer GROUNDED in
// them and cite the sources. The knowledge base can be edited by an extension officer without
// retraining anything. Production: embeddings + pgvector; here: keyword overlap, same pipeline shape.
export interface Doc { id: string; topic: string; text: string; }
const STOP = new Set(["the", "a", "an", "is", "are", "my", "i", "me", "you", "your", "to", "of", "and", "or", "in", "on", "what", "how", "much", "many", "do", "should", "when", "for", "it", "at", "be", "can", "with", "this", "that", "from", "by", "as", "if", "any", "will", "not"]);
function tokens(s: string): string[] { return (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP.has(t)); }
export class Retriever {
  constructor(private readonly docs: Doc[]) {}
  topK(query: string, k = 2): Doc[] {
    const q = new Set(tokens(query));
    return this.docs.map((d) => ({ d, score: tokens(d.text + " " + d.topic).filter((t) => q.has(t)).length }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, k).map((x) => x.d);
  }
  size(): number { return this.docs.length; }
}
export type Answerer = (query: string, context: Doc[]) => string;
export const groundedAnswerer: Answerer = (_q, ctx) => (ctx.length ? ctx.map((d) => d.text).join(" ") : "");
export class RagPipeline {
  constructor(private readonly retriever: Retriever, private readonly answerer: Answerer = groundedAnswerer) {}
  answer(query: string): { answer: string; sources: string[] } {
    const ctx = this.retriever.topK(query);
    return { answer: this.answerer(query, ctx), sources: ctx.map((d) => d.id) };
  }
}
