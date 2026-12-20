# Neerova Backend — Week 16 (Real Model, Semantic Advisor, Google Sign-in, Real Integrations)

`v0.16.0-week16` · branch `feature/week-16-ai-identity-integrations`

Closing the gaps III. Every remaining gap that needs only code (no hardware, no business account) is closed: a real language model can drive the planning agent, the farmer advisor retrieves by meaning-like similarity (optionally in pgvector), extension officers can sign in with Google, weather and SMS can be real, and metrics can be scraped by Prometheus. Everything is off by default and switched on by environment variables, so `npm test` and `npm run demo` still need no keys.

## Run it
```bash
cd neerova-backend
npm install
npm test          # 178 tests (10 need PostgreSQL/Redis/pgvector and are skipped without them)
npm run demo      # Week 16 section first
curl localhost:3000/metrics/prometheus     # after npm start
```
To try a real model, put these in `.env` (any OpenAI-compatible provider, or a local Ollama server):
```
NEEROVA_LLM_PROVIDER=openai-compatible
NEEROVA_LLM_BASE_URL=https://api.openai.com/v1
NEEROVA_LLM_API_KEY=...
NEEROVA_LLM_MODEL=...
NEEROVA_AUTONOMY=SHADOW
```

## What changed
| Topic | Where |
|---|---|
| **Real LLM adapter + daily budget** | `src/ai/OpenAiCompatibleLlm.ts` (`OpenAiCompatibleLlm`, `BudgetedLlm`, `REACT_SYSTEM_PROMPT`) |
| **Embeddings and vector search** | `src/ai/Embeddings.ts` (`HashingEmbedder`, `OpenAiCompatibleEmbedder`, `cosine`), `src/ai/VectorIndex.ts` (`InMemoryVectorIndex`, `SemanticRetriever`) |
| **pgvector** | `src/persistence/postgres/PgVectorIndex.ts`; compose and CI now use the `pgvector/pgvector:pg16` image |
| **Async RAG port** | `DocRetriever` in `src/ai/Rag.ts`; `RagPipeline.answer` is now async |
| **Google sign-in for officers** | `src/identity/GoogleIdTokenVerifier.ts`, `src/accounts/GoogleSignInService.ts`, `POST /auth/google` |
| **Accounts** | `Account.email`, `Account.googleSub`, `findByEmail`, `findByGoogleSub` |
| **Real weather** | `src/integrations/OpenWeatherMapApi.ts` (`parseFarmLocations`) |
| **Real SMS** | `src/integrations/TwilioSmsChannel.ts` |
| **Prometheus** | `MetricsRegistry.toPrometheus()`, `GET /metrics/prometheus` |
| **Config** | `src/shared/config.ts`: LLM, retrieval, embeddings, pgvector, Google, OpenWeatherMap, Twilio; planner timeout 90 s with a real model |
| **Tests** | `RealLlm.test.ts` (5), `SemanticRag.test.ts` (6), `GoogleSignIn.test.ts` (5), `Integrations.test.ts` (5), `PgVector.integration.test.ts` (1) |
| **Decisions** | [ADR-024](../docs/adr/ADR-024-real-llm-behind-the-port-with-a-daily-call-budget.md), [ADR-025](../docs/adr/ADR-025-embedding-retrieval-for-the-advisor-optionally-in-pgvector.md), [ADR-026](../docs/adr/ADR-026-google-openid-connect-sign-in-for-extension-officers.md), [ADR-027](../docs/adr/ADR-027-real-weather-and-sms-adapters-prometheus-metrics.md) |

## Still not built (and why)
| Gap | Why |
|---|---|
| ESP32 pond nodes, Raspberry Pi edge box, field trial, calibrated pond model | Needs hardware and a partner pond; the MQTT contract and Mosquitto config are ready |
| FCM push, bKash checkout | Need a Firebase project with app registration and a bKash merchant account |
| Farmer app (React Native, Bangla) | A separate container; not part of this backend course |
| Asynchronous repository ports (true multi-instance) | Proposed next ADR (see ADR-021) |
