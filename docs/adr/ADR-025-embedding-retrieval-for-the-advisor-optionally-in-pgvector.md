# ADR-025 — Embedding retrieval for the farmer advisor, optionally stored in pgvector

- **Status:** Accepted
- **Week:** 16
- **Source:** [Week16_ARCHITECTURE.md](../weeks/Week16_ARCHITECTURE.md)
- **Refines:** ADR-017 (RAG advisor)

## Context
The advisor's keyword retriever only matched exact words: "liming acidic water" found nothing about lime and pH. Farmers type in many forms, with spelling mistakes, and (later) in Bangla transliteration.

## Decision
We will retrieve by vector similarity behind a `DocRetriever` port: `SemanticRetriever` embeds the knowledge base once and returns the passages with the highest cosine similarity above a minimum score (so off-topic questions still escalate). The default embedder is `HashingEmbedder` (words plus 3-letter pieces hashed into 256 dimensions: no model, no network, repeatable); `OpenAiCompatibleEmbedder` can use a hosted embedding model. Vectors live in `InMemoryVectorIndex`, or in PostgreSQL with pgvector (`PgVectorIndex`, `NEEROVA_PGVECTOR=on`). Specialist advisors share one index and each sees only its own passages. `NEEROVA_ADVISOR_RETRIEVAL=keyword` restores the Week 11 behaviour.

## Alternatives
*A separate vector database (Pinecone, Qdrant)*: one more service to run; PostgreSQL is already there. *Hosted embeddings only*: needs a key and network for every question, and changes results between model versions.

## Consequences
+ Word forms and typos now find the right passage; tests show a case keyword search misses. + The knowledge base can grow to thousands of passages in pgvector without code changes. − Hashing embeddings capture spelling, not meaning; true synonyms ("gasping" ≈ "low oxygen") need a hosted embedding model. − pgvector must be installed on the server (the compose and CI images include it).
