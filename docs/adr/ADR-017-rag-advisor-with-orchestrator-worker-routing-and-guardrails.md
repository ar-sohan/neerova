# ADR-017 — RAG advisor with orchestrator–worker routing and guardrails

- **Status:** Accepted
- **Week:** 11
- **Source:** [Week11_ARCHITECTURE.md](../weeks/Week11_ARCHITECTURE.md)

## Context
farmers ask practical questions at night; answers must be correct, local and traceable, and the chat must not leak data or give dangerous chemical doses.

## Decision
We will answer only from an officer-maintained knowledge base (retrieve → ground → cite), route questions to specialist advisors via a supervisor, and wrap the whole advisor in input/output guardrails; unknown topics are escalated, not invented.

## Alternatives
*Fine-tuned model* — expensive to update, no citations. *Free-form LLM chat* — hallucination and liability risk.

## Consequences
+ editable knowledge without retraining; + every answer cites a KB entry. − keyword retrieval misses paraphrases (embeddings + pgvector later); − the KB must be maintained.
