# Neerova — Architecture (Week 14)

## Why CI is architecture
Quality attributes only stay true if something checks them on every change. The layering fitness test (ADR-001), the planning-latency test (Week 8) and the safety tests all became *executable architecture* in earlier weeks; Week 14 makes sure they actually run, on a clean machine, for every push.

```
git push ──▶ GitHub Actions (ubuntu, Node 22)
               ├─ npm ci            exact versions from package-lock.json
               ├─ npm test          strict tsc build + node:test (135 tests, incl. fitness functions)
               ├─ npm run compare   the experiment from the architecture review still runs
               └─ npm audit         runtime dependencies, high severity and above
```

## The breaker, redrawn
```
           failures ≥ threshold                    cool-down passed
 CLOSED ───────────────────────────▶ OPEN ─────────────────────────▶ HALF_OPEN
   ▲                                  ▲                                  │
   │            trial succeeds        │          trial fails             │
   └──────────────────────────────────┴──────────────────────────────────┘
```
Differences from the course reference: only **one** trial call may run in HALF_OPEN (others are refused, so a recovering planner is not flooded at dusk); callers learn **when** to try again (`retryInMs`); input errors that are our own fault can be excluded (`isFailure`); and the breaker reports transitions so `/metrics` shows how often the cloud planner trips.

## Retry, redrawn
Waits grow `base, 2·base, 4·base…`, capped at `maxDelayMs`. With `jitter`, each wait is drawn from `[delay/2, delay]` so a thousand edge boxes that lost the network together do not retry together. `shouldRetry` stops at once for errors that will never succeed (a 400 from bKash). The last error is rethrown unchanged so the breaker sees the real cause.

## ADR-020 — CI gate on every push; own resilience primitives · *Accepted (W14)*
See [ADR-020](../docs/adr/ADR-020-ci-gate-on-every-push-and-own-resilience-primitives.md).
