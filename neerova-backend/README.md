# Neerova Backend — Week 14 (Continuous Integration & Our Own Resilience Code)

`v0.14.0-week14` · branch `feature/week-14-ci-own-resilience`

The first of three "closing the gaps" weeks after the course. Week 14 adds the cheapest, most valuable safeguard a team can have, a CI pipeline, and replaces the resilience files that had been copied from the course's UniRide reference with code written for Neerova.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 135 tests
```
Push any branch to GitHub and open the **Actions** tab: the `ci` workflow builds, tests, runs the planner comparison and audits dependencies.

## What changed
| Topic | Where |
|---|---|
| **CI pipeline** | `.github/workflows/ci.yml`: `npm ci` → `npm test` → `npm run compare` → `npm audit --omit=dev --audit-level=high` |
| **Circuit breaker (rewritten)** | `src/resilience/CircuitBreaker.ts`: one trial at a time in HALF_OPEN, `CircuitOpenError.retryInMs`, `isFailure` filter, `onStateChange` listeners, `stats()` |
| **Retry (rewritten)** | `src/resilience/retry.ts`: capped exponential backoff, optional jitter, `shouldRetry`, `backoffDelay()` exported for testing |
| **Breaker metrics** | `src/composition/container.ts`: the cloud-planner breaker logs and counts every state change |
| **Cross-platform clean build** | `package.json`: `npm run build` deletes `dist/` first (works on Windows too), so deleted tests never run from stale JavaScript |
| **Decision** | [ADR-020](../docs/adr/ADR-020-ci-gate-on-every-push-and-own-resilience-primitives.md) |
