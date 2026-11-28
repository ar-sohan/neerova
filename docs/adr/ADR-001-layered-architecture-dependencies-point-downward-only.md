# ADR-001 — Layered architecture; dependencies point downward only

- **Status:** Accepted
- **Week:** 2
- **Source:** [Week02_ARCHITECTURE.md](../weeks/Week02_ARCHITECTURE.md)

## Context
four developers will grow this codebase in parallel; business rules (especially safety rules) must be testable without HTTP or a database.

## Decision
We will use presentation → application → domain → infrastructure layers, with downward-only dependencies, enforced by `test/layering.test.ts`.

## Alternatives
*Unstructured Express app* — fastest start, but rules leak into route handlers (fat controllers). *Hexagonal from day one* — cleaner, but more ceremony than a 4-person team needs now.

## Consequences
+ safety logic is framework-free and unit-tested; + the rule is machine-checked. − more files and mapping (DTOs); − every request crosses several layers.
