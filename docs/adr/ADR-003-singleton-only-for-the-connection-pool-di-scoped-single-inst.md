# ADR-003 — Singleton only for the connection pool; DI-scoped single instances elsewhere

- **Status:** Accepted
- **Week:** 3
- **Source:** [Week03_ARCHITECTURE.md](../weeks/Week03_ARCHITECTURE.md)

## Context
several collaborators (config, logger, alert dispatcher) need exactly one instance, but a classic Singleton is hidden global state that makes tests order-dependent.

## Decision
We will use the Singleton pattern only for `DatabasePool`, where a hard external limit (RDS connections) makes "one per process" a correctness rule. Everything else is created once in the composition root and injected.

## Alternatives
*Singleton everywhere* — convenient, but global mutable state and hidden dependencies. *No Singleton at all, pool injected* — also valid; rejected for the pool because a second pool created by mistake would silently break the connection budget.

## Consequences
+ connection budget guaranteed; + all other objects stay substitutable in tests. − the pool needs a `resetForTests()` escape hatch; − a Singleton is harder to replace when we move to a managed proxy (RDS Proxy), so the pool sits behind `infrastructure/`.
