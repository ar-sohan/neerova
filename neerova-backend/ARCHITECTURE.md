# Neerova — Architecture (Week 16)

## Ports and the adapters behind them (after Week 16)
| Port | Default adapter (tests, demo) | Production adapter | Switched by |
|---|---|---|---|
| `LlmClient` | `HeuristicLlm` | `BudgetedLlm(OpenAiCompatibleLlm)` | `NEEROVA_LLM_PROVIDER` |
| `DocRetriever` | `SemanticRetriever` + `HashingEmbedder` + `InMemoryVectorIndex` | same with `PgVectorIndex` and/or `OpenAiCompatibleEmbedder` | `NEEROVA_ADVISOR_RETRIEVAL`, `NEEROVA_PGVECTOR`, `NEEROVA_EMBEDDING_PROVIDER` |
| `WeatherPort` | `SimulatedWeatherApi` | `OpenWeatherMapApi` (behind TtlCache and Redis) | `OPENWEATHERMAP_API_KEY` |
| `AlertChannel` (sms) | `SmsChannel` stand-in | `TwilioSmsChannel` (behind the Week 4 decorators) | `TWILIO_ACCOUNT_SID` |
| identity | phone OTP | + `GoogleIdTokenVerifier` for officers | `NEEROVA_GOOGLE_CLIENT_ID` |
| `PlanRepository`, `ReadingRepository`, ledger, payments, outbox | in memory | PostgreSQL (Week 15) | `DATABASE_URL` |
| key-value | none | Redis (Week 15) | `REDIS_URL` |

This table is the whole story of Weeks 14–16: **no use case, rule or entity learned about any of these providers.** Only adapters and the composition root changed.

## The real model inside propose → verify → act
```
ReActPlanningAgent ──prompt──▶ BudgetedLlm ──▶ OpenAiCompatibleLlm ──HTTPS──▶ provider
      │  (≤ 8 steps; read-only tools; PlanOutputGuard)        │ daily limit     │ temperature 0, stop "\nObservation:"
      ▼
ResilientPlanningAgent (breaker, 90 s timeout, bulkhead) ──fails──▶ local strategy planner
      ▼
SafetyChecker (deterministic, pessimistic forecast) ──▶ APPROVED / REPAIRED / REJECTED ──▶ outbox ──▶ ledger
```

## Semantic retrieval
```
question ─▶ embed (256 numbers) ─▶ nearest passages by cosine similarity (≥ 0.2) ─▶ grounded answer + [sources]
                                     └─ InMemoryVectorIndex, or PostgreSQL:  ORDER BY embedding <=> $1::vector
```
`HashingEmbedder` hashes each word and its 3-letter pieces (`#li`, `lim`, `imi` …) into 256 slots with a ±1 sign, then scales the vector to length 1. Words that share pieces (lime / liming, oxygen / oxygenation / oxigen) produce vectors that point in similar directions.

## Officer sign-in sequence
```
Officer's browser ──Google sign-in──▶ Google ──ID token (RS256 JWT)──▶ browser
browser ──POST /auth/google {idToken}──▶ AuthController ──▶ GoogleSignInService
   GoogleIdTokenVerifier: signature with Google's JWKS key (kid), iss, aud = our client id, exp, email_verified, [hd]
   account by googleSub, else by registered email (link once) ─▶ must be role "officer"
◀── { token: Neerova JWT (15 min), role: "officer" }
```
