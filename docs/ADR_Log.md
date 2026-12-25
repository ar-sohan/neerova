# Neerova — Architecture Decision Log

Format: Nygard (2011) — Title · Status · Context · Decision ("We will…") · Alternatives (and why rejected) ·
Consequences (+ and −). ADRs are **immutable**: a changed decision gets a new ADR that supersedes the old
one. Statuses used: Proposed · Accepted · Deprecated · Superseded.

| ADR | Title | Status | Week |
|---|---|---|---|
| [ADR-000](adr/ADR-000-polyglot-persistence-by-cap-class.md) | Polyglot persistence by CAP class | Accepted | W1 |
| [ADR-001](adr/ADR-001-layered-architecture-dependencies-point-downward-only.md) | Layered architecture; dependencies point downward only | Accepted | W2 |
| [ADR-002](adr/ADR-002-start-as-a-modular-monolith.md) | Start as a modular monolith | Accepted | W2 |
| [ADR-003](adr/ADR-003-singleton-only-for-the-connection-pool-di-scoped-single-inst.md) | Singleton only for the connection pool; DI-scoped single instances elsewhere | Accepted | W3 |
| [ADR-004](adr/ADR-004-species-profile-as-an-abstract-factory.md) | Species profile as an Abstract Factory | Accepted | W3 |
| [ADR-005](adr/ADR-005-wrappers-preserve-the-wrapped-interface.md) | Wrappers preserve the wrapped interface | Accepted | W4 |
| [ADR-006](adr/ADR-006-replace-conditionals-with-delegated-behaviour.md) | Replace conditionals with delegated behaviour | Accepted | W5 |
| [ADR-007](adr/ADR-007-distributed-patterns-inside-the-modular-monolith-defer-extra.md) | Distributed patterns inside the modular monolith; defer extraction | Accepted | W6 |
| [ADR-008](adr/ADR-008-edge-first-authority-the-edge-decides-the-cloud-advises.md) | Edge-first authority: the edge decides, the cloud advises | Accepted | W6 |
| [ADR-009](adr/ADR-009-stateless-scale-out-with-per-dependency-resilience.md) | Stateless scale-out with per-dependency resilience | Accepted | W8 |
| [ADR-010](adr/ADR-010-cache-aside-with-ttl-for-third-party-reference-data.md) | Cache-aside with TTL for third-party reference data | Accepted | W9 |
| [ADR-011](adr/ADR-011-zero-trust-otp-short-lived-jwt-for-people-per-farm-api-keys-.md) | Zero-Trust: OTP + short-lived JWT for people, per-farm API keys for edge boxes | Accepted | W9 |
| [ADR-012](adr/ADR-012-logs-metrics-and-traces-correlated-by-traceid.md) | Logs, metrics and traces correlated by traceId | Accepted | W9 |
| [ADR-013](adr/ADR-013-hash-chained-decision-log-instead-of-a-blockchain.md) | Hash-chained decision log instead of a blockchain | Accepted | W10 |
| [ADR-014](adr/ADR-014-shared-mqtt-contract-with-qos-by-message-type.md) | Shared MQTT contract with QoS by message type | Accepted | W10 |
| [ADR-015](adr/ADR-015-propose-verify-act-the-llm-agent-never-actuates.md) | Propose–verify–act: the LLM agent never actuates | Accepted | W11 |
| [ADR-016](adr/ADR-016-autonomy-modes-for-human-in-the-loop-rollout.md) | Autonomy modes for human-in-the-loop rollout | Accepted | W11 |
| [ADR-017](adr/ADR-017-rag-advisor-with-orchestrator-worker-routing-and-guardrails.md) | RAG advisor with orchestrator–worker routing and guardrails | Accepted | W11 |
| [ADR-018](adr/ADR-018-serverless-only-for-bursty-stateless-jobs.md) | Serverless only for bursty, stateless jobs | Accepted | W13 |
| [ADR-019](adr/ADR-019-metric-driven-canary-for-planner-versions-blue-green-for-the.md) | Metric-driven canary for planner versions; blue-green for the API | Accepted | W13 |
| [ADR-020](adr/ADR-020-ci-gate-on-every-push-and-own-resilience-primitives.md) | CI gate on every push; resilience primitives written in our own style | Accepted | W14 |
| [ADR-021](adr/ADR-021-postgresql-and-redis-behind-the-existing-ports.md) | PostgreSQL and Redis behind the existing ports; commit-before-acknowledge write queue | Accepted | W15 |
| [ADR-022](adr/ADR-022-transactional-outbox-for-plan-events.md) | Transactional outbox for plan events | Accepted | W15 |
| [ADR-023](adr/ADR-023-containers-for-the-api-and-its-dependencies-secrets-in-the-environment.md) | Containers for the API and its dependencies; secrets in the environment | Accepted | W15 |
| [ADR-024](adr/ADR-024-real-llm-behind-the-port-with-a-daily-call-budget.md) | A real LLM behind the LlmClient port, with a daily call budget | Accepted | W16 |
| [ADR-025](adr/ADR-025-embedding-retrieval-for-the-advisor-optionally-in-pgvector.md) | Embedding retrieval for the farmer advisor, optionally stored in pgvector | Accepted | W16 |
| [ADR-026](adr/ADR-026-google-openid-connect-sign-in-for-extension-officers.md) | Google (OpenID Connect) sign-in for extension officers | Accepted | W16 |
| [ADR-027](adr/ADR-027-real-weather-and-sms-adapters-prometheus-metrics.md) | Real weather and SMS adapters; Prometheus metrics | Accepted | W16 |
| [ADR-028](adr/ADR-028-review-hardening-roles-safe-defaults-trusted-readings.md) | Review hardening: role checks, safe defaults, trusted readings | Accepted | bug fix |

## Open / proposed (next ADRs)
| ADR | Title | Status |
|---|---|---|
| — | Asynchronous repository ports, so every read can go to PostgreSQL (true multi-instance scale-out) | Proposed |
| — | FCM push and bKash Tokenized Checkout adapters (need a Firebase project and a bKash merchant account) | Proposed |
| — | Edge-box runtime on Raspberry Pi with a real MQTT client (hardware pilot) | Proposed |
| — | Extract the Planning service (first extraction per ADR-002) | Deferred: no measured need |
