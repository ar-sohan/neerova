# Neerova Backend — Week 9 (Performance, Security & ADRs)

`v0.9.0-week9` · branch `feature/week-09-performance-security`

Builds on Weeks 1–8. Week 9 adds cache-aside caching with TTLs, a Zero-Trust security pipeline, and the
three observability pillars — each recorded as an ADR.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 93 tests (incl. a secured HTTP suite)
npm run demo
# secured mode:
NEEROVA_SECURITY=on NEEROVA_JWT_SECRET=change-me-to-a-long-secret NEEROVA_EDGE_API_KEYS=edge-key-01:farm_01 npm start
```
```bash
curl -X POST localhost:3000/auth/otp/request -H 'content-type: application/json' -d '{"phone":"+8801700000001"}'
# the 6-digit code is "sent by SMS" (see the server log / SMS outbox), then:
curl -X POST localhost:3000/auth/otp/verify -H 'content-type: application/json' -d '{"phone":"+8801700000001","code":"<code>"}'
curl localhost:3000/farms/farm_01/ponds -H "authorization: Bearer <token>"
curl -X POST localhost:3000/ponds/pond_01/readings -H 'x-api-key: edge-key-01' -H 'content-type: application/json' -d '{"dissolvedOxygenMgL":6.4,"temperatureC":29,"ph":7.4}'
curl localhost:3000/metrics -H "authorization: Bearer <token>"
```

## Lecture → code map (Week 9)
| Topic | Where | Neerova use |
|---|---|---|
| **Cache-aside + TTL** | `performance/TtlCache.ts`, `weather/CachingWeatherProvider.ts` | Tonight's weather per farm cached 30 min: 500 ponds planning at dusk = 1 OpenWeatherMap call. |
| Weather in the safety layer | `planning/rules.ts`, `PlanningContext.weather` | An overcast day → +15 % oxygen demand in the pessimistic forecast → more aeration. If weather is unavailable the plan proceeds (rule stays pessimistic). |
| **Zero Trust pipeline** | `http/middleware/security.ts` | authenticate (401) → rate limit (429) → authorise (403) → validate (400). Only `/health` and `/auth/*` are public. |
| **JWT** | `security/JwtService.ts` | HS256, 15-minute expiry, constant-time signature check. |
| **Phone OTP login** | `accounts/OtpService.ts` (owner: Tanzimul) | 6-digit code by SMS, 5-minute TTL, 3 attempts → JWT. Farmers don't need passwords. |
| **API keys (M2M)** | `security/ApiKeyGuard.ts` | One key per farm's edge box, stored hashed; an edge key may **only** post readings. |
| **Authorisation** | `farmGuard`/`pondGuard`/`planGuard` | A farmer can only reach ponds and plans of their own farm; officers see all. |
| **Rate limiting** | `security/RateLimiter.ts` | Token bucket per principal. |
| **Observability** | `observability/MetricsRegistry.ts`, `Tracer.ts`, `MetricsObserver.ts`, `middleware/tracing.ts` | Structured JSON logs carry `traceId`; `x-trace-id` header on every response; `/metrics` shows counters + p50/p95/p99 latencies, breaker state, cache stats, safety intervention rate. |
| **ADRs** | `ARCHITECTURE.md` | ADR-010, ADR-011, ADR-012 (Nygard format). |

Security is **opt-in** (`NEEROVA_SECURITY=on`) so the earlier weeks' demos and tests keep working.
