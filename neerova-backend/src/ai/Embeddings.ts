import { FetchLike } from "./OpenAiCompatibleLlm";
// EMBEDDINGS (Week 16, ADR-025). An embedding turns a piece of text into a list of numbers (a vector)
// so that texts with similar meaning end up close together. Retrieval then becomes geometry: embed
// the farmer's question and find the knowledge-base passages whose vectors point the same way
// (highest cosine similarity).
//
// Two embedders share one port:
//  * HashingEmbedder: no model, no network, fully repeatable. It hashes words and their 3-letter
//    pieces into a fixed number of slots, so "oxygenation" still lands near "oxygen" and typos
//    like "oxigen" near the right passage. This is the default.
//  * OpenAiCompatibleEmbedder: a hosted embedding model for real semantic similarity
//    ("fish gasping at dawn" near "low dissolved oxygen" without sharing words).
export interface Embedder { readonly dimensions: number; readonly name: string; embed(texts: string[]): Promise<number[][]>; }

const STOP = new Set(["the", "a", "an", "is", "are", "my", "i", "me", "you", "your", "to", "of", "and", "or", "in", "on", "what", "how", "much", "many", "do", "should", "when", "for", "it", "at", "be", "can", "with", "this", "that", "from", "by", "as", "if", "any", "will", "not"]);
export function words(s: string): string[] { return (s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP.has(t)); }

/** FNV-1a: a tiny, fast, well-spread string hash (32-bit). */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export function normalise(v: number[]): number[] {
  const len = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return len === 0 ? v : v.map((x) => x / len);
}
/** Cosine similarity of two vectors: 1 = same direction, 0 = unrelated. */
export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class HashingEmbedder implements Embedder {
  readonly name: string;
  constructor(readonly dimensions = 256) { this.name = `hashing-${dimensions}`; }
  async embed(texts: string[]): Promise<number[][]> { return texts.map((t) => this.one(t)); }
  private one(text: string): number[] {
    const v = new Array<number>(this.dimensions).fill(0);
    const add = (feature: string, weight: number) => {
      const h = fnv1a(feature);
      v[h % this.dimensions] += (h & 0x80000000 ? -1 : 1) * weight;   // the sign bit spreads collisions out
    };
    for (const w of words(text)) {
      add(`w:${w}`, 1);
      const padded = `#${w}#`;
      for (let i = 0; i + 3 <= padded.length; i++) add(`g:${padded.slice(i, i + 3)}`, 0.5);
    }
    return normalise(v);
  }
}

export class OpenAiCompatibleEmbedder implements Embedder {
  readonly name: string;
  constructor(private readonly opts: { baseUrl: string; apiKey: string; model: string; dimensions: number; fetch?: FetchLike }) { this.name = opts.model; }
  get dimensions(): number { return this.opts.dimensions; }
  async embed(texts: string[]): Promise<number[][]> {
    const f = this.opts.fetch ?? (globalThis.fetch as unknown as FetchLike);
    const res = await f(`${this.opts.baseUrl.replace(/\/+$/, "")}/embeddings`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.opts.apiKey}` },
      body: JSON.stringify({ model: this.opts.model, input: texts }),
    });
    if (!res.ok) throw new Error(`embedding provider answered HTTP ${res.status}`);
    const body = (await res.json()) as { data: { index: number; embedding: number[] }[] };
    const out = [...body.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
    if (out.some((e) => e.length !== this.dimensions)) throw new Error(`expected ${this.dimensions}-dimensional embeddings`);
    return out;
  }
}
