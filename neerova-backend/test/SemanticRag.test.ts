import { test } from "node:test";
import assert from "node:assert/strict";
import { HashingEmbedder, OpenAiCompatibleEmbedder, cosine } from "../src/ai/Embeddings";
import { InMemoryVectorIndex, SemanticRetriever } from "../src/ai/VectorIndex";
import { Retriever, RagPipeline } from "../src/ai/Rag";
import { AdvisorAgent } from "../src/ai/AdvisorAgent";
import { aquacultureKb } from "../src/ai/knowledgeBase";
import { PgVectorIndex, toVectorLiteral } from "../src/persistence/postgres/PgVectorIndex";
import { FetchLike } from "../src/ai/OpenAiCompatibleLlm";

test("hashing embeddings are repeatable, unit length, and close for related words", async () => {
  const e = new HashingEmbedder(256);
  const [a, b, c, a2] = await e.embed(["dissolved oxygen", "oxygenation", "bkash subscription", "dissolved oxygen"]);
  assert.deepEqual(a, a2);
  assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-9);
  assert.ok(cosine(a, b) > cosine(a, c), "oxygen is nearer oxygenation than billing");
});

test("semantic retrieval finds passages that share no exact keyword with the question", async () => {
  const q = "liming acidic water";
  assert.ok(!new Retriever(aquacultureKb).topK(q).some((d) => d.id === "kb_ph"), "keyword search misses it");
  const semantic = new SemanticRetriever(aquacultureKb, new HashingEmbedder());
  assert.equal((await semantic.topK(q))[0]?.id, "kb_ph");
});

test("off-topic questions retrieve nothing, so the advisor still escalates instead of guessing", async () => {
  const advisor = new AdvisorAgent("general", new RagPipeline(new SemanticRetriever(aquacultureKb, new HashingEmbedder())));
  assert.match(await advisor.handle("Can you recommend a cricket bat?"), /forwarded your question/);
  assert.match(await advisor.handle("How much feed for pangasius?"), /sources: kb_feed_rate/);
});

test("specialists can share one index and still only see their own passages", async () => {
  const index = new InMemoryVectorIndex(), e = new HashingEmbedder();
  const water = new SemanticRetriever(aquacultureKb.filter((d) => d.topic.includes("water")), e, index);
  const billing = new SemanticRetriever(aquacultureKb.filter((d) => d.topic.includes("billing")), e, index);
  await water.indexDocs(); await billing.indexDocs();
  assert.equal(await index.size(), 5);
  assert.deepEqual((await billing.topK("bkash payment charged twice")).map((d) => d.id), ["kb_billing"]);
  assert.ok((await water.topK("bkash payment charged twice")).every((d) => d.topic.includes("water")));
});

test("pgvector adapter: correct literal format and cosine-distance query", async () => {
  assert.equal(toVectorLiteral([0.5, -1, 0]), "[0.5,-1,0]");
  assert.throws(() => toVectorLiteral([NaN]), /non-finite/);
  const seen: { sql: string; params: unknown[] }[] = [];
  const db = { query: async (sql: string, params: unknown[] = []) => {
    seen.push({ sql, params });
    return { rows: sql.includes("ORDER BY") ? [{ id: "kb_ph", topic: "water ph lime", text: "Keep pH…", score: "0.81" }] : [], rowCount: 0 };
  } };
  const index = new PgVectorIndex(db as never, 3);
  await index.ensureSchema();
  assert.match(seen[0].sql, /CREATE EXTENSION IF NOT EXISTS vector/);
  assert.match(seen[1].sql, /embedding vector\(3\)/);
  const hits = await index.search([1, 0, 0], 2);
  assert.match(seen[2].sql, /ORDER BY embedding <=> \$1::vector LIMIT \$2/);
  assert.deepEqual(seen[2].params, ["[1,0,0]", 2]);
  assert.equal(hits[0].score, 0.81);
  assert.throws(() => new PgVectorIndex(db as never, 3, "docs; DROP TABLE plans"), /invalid table name/);
});

test("hosted embedder: keeps the provider's order by index and checks dimensions", async () => {
  const fetch: FetchLike = async () => ({ ok: true, status: 200, text: async () => "",
    json: async () => ({ data: [{ index: 1, embedding: [0, 1] }, { index: 0, embedding: [1, 0] }] }) });
  const e = new OpenAiCompatibleEmbedder({ baseUrl: "https://x/v1", apiKey: "k", model: "embed-small", dimensions: 2, fetch });
  assert.deepEqual(await e.embed(["first", "second"]), [[1, 0], [0, 1]]);
  const wrongSize = new OpenAiCompatibleEmbedder({ baseUrl: "https://x/v1", apiKey: "k", model: "m", dimensions: 3, fetch });
  await assert.rejects(wrongSize.embed(["a", "b"]), /3-dimensional/);
});
