import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { PgSqlClient } from "../src/persistence/postgres/PgSqlClient";
import { PgVectorIndex } from "../src/persistence/postgres/PgVectorIndex";
import { HashingEmbedder } from "../src/ai/Embeddings";
import { SemanticRetriever } from "../src/ai/VectorIndex";
import { aquacultureKb } from "../src/ai/knowledgeBase";

// Runs only when NEEROVA_TEST_DATABASE_URL points at a PostgreSQL that HAS the pgvector extension
// (the pgvector/pgvector:pg16 image used by docker-compose.yml and CI). Otherwise it is skipped.
const url = process.env.NEEROVA_TEST_DATABASE_URL;
let db: PgSqlClient | undefined;
let available = false;
before(async () => {
  if (!url) return;
  db = PgSqlClient.fromUrl(url, 2);
  const { rows } = await db.query("SELECT 1 FROM pg_available_extensions WHERE name = 'vector'");
  available = rows.length > 0;
});
after(async () => { await db?.close(); });

test("pgvector: the advisor's knowledge base is stored and searched inside PostgreSQL", async (t) => {
  if (!db || !available) { t.skip("needs PostgreSQL with the pgvector extension"); return; }
  await db.query("DROP TABLE IF EXISTS advisor_docs_test");
  const index = new PgVectorIndex(db, 256, "advisor_docs_test");
  await index.ensureSchema();
  const retriever = new SemanticRetriever(aquacultureKb, new HashingEmbedder(256), index);
  assert.equal((await retriever.topK("liming acidic water"))[0]?.id, "kb_ph");
  assert.equal(await index.size(), aquacultureKb.length);
  await retriever.indexDocs();                                   // upsert is idempotent
  assert.equal(await index.size(), aquacultureKb.length);
});
