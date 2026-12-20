# ADR-020 — CI gate on every push; resilience primitives written in our own style

- **Status:** Accepted
- **Week:** 14
- **Source:** [Week14_ARCHITECTURE.md](../weeks/Week14_ARCHITECTURE.md)

## Context
Until Week 13 the tests only ran when someone remembered to type `npm test`, so `main` could be broken without anyone knowing. Separately, `CircuitBreaker.ts`, `retry.ts` and `CircuitBreaker.test.ts` were near-verbatim copies of the course's UniRide reference code, which is an academic-honesty risk and teaches less than writing them.

## Decision
We will run a GitHub Actions workflow (`.github/workflows/ci.yml`) on every push and pull request: `npm ci` → `npm test` (strict TypeScript build + all tests) → `npm run compare` → `npm audit --omit=dev --audit-level=high`. A red build blocks merging. We will also replace the copied resilience code with our own implementation: a breaker with a single HALF_OPEN trial, `retryInMs`, an `isFailure` filter, state-change listeners and stats; and retry with a capped backoff, optional jitter and a `shouldRetry` predicate.

## Alternatives
*Run tests by hand before merging*: relies on memory, which fails exactly when people are busy. *A heavier pipeline (lint, coverage gates, deploy)*: worth adding later, but a fast, simple gate gives most of the value now. *Keep the copied files and cite them*: honest, but the rewrite is small and is a better learning exercise.

## Consequences
+ Every commit on GitHub shows ✓ or ✗; a broken `main` is visible within minutes. + `npm audit` catches known-vulnerable runtime packages. + The breaker now reports state changes as metrics (`breaker.cloud-planner.open`). − CI minutes are a shared free-tier resource. − Our own breaker must now be maintained by us; the tests (8 for the breaker, 6 for retry) are the safety net.
