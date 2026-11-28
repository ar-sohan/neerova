# Neerova — Architecture (Week 3)

## Creational patterns and the quality attributes they serve
| Pattern | Quality attribute |
|---|---|
| Singleton `DatabasePool` | Availability / reliability — never exceed the database's connection limit |
| Factory Method alert channels | Maintainability (OCP) — new channel without touching dispatch logic |
| Abstract Factory species profiles | Safety / correctness — thresholds and feeding always match the species |
| Builder night plans | Reliability — invalid plans cannot be constructed; proposals are immutable |

## ADR-003 — Singleton only for the connection pool; DI-scoped single instances elsewhere · *Accepted (W3)*
**Context:** several collaborators (config, logger, alert dispatcher) need exactly one instance, but a classic Singleton is hidden global state that makes tests order-dependent.
**Decision:** We will use the Singleton pattern only for `DatabasePool`, where a hard external limit (RDS connections) makes "one per process" a correctness rule. Everything else is created once in the composition root and injected.
**Alternatives:** *Singleton everywhere* — convenient, but global mutable state and hidden dependencies. *No Singleton at all, pool injected* — also valid; rejected for the pool because a second pool created by mistake would silently break the connection budget.
**Consequences:** + connection budget guaranteed; + all other objects stay substitutable in tests. − the pool needs a `resetForTests()` escape hatch; − a Singleton is harder to replace when we move to a managed proxy (RDS Proxy), so the pool sits behind `infrastructure/`.

## ADR-004 — Species profile as an Abstract Factory · *Accepted (W3)*
**Context:** shrimp, tilapia and pangasius need different DO limits and feeding rates; three modules used separate hard-coded numbers.
**Decision:** We will obtain oxygen thresholds and the feeding policy from one `SpeciesProfileFactory` per species.
**Alternatives:** *A config table per module* — simple, but nothing keeps the tables consistent. *One big Species class with switch statements* — breaks OCP for each new species.
**Consequences:** + a new species is one factory class; + modules can't disagree. − extra indirection; − values are still expert estimates and must be validated on real ponds.
