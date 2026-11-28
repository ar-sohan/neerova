# ADR-004 — Species profile as an Abstract Factory

- **Status:** Accepted
- **Week:** 3
- **Source:** [Week03_ARCHITECTURE.md](../weeks/Week03_ARCHITECTURE.md)

## Context
shrimp, tilapia and pangasius need different DO limits and feeding rates; three modules used separate hard-coded numbers.

## Decision
We will obtain oxygen thresholds and the feeding policy from one `SpeciesProfileFactory` per species.

## Alternatives
*A config table per module* — simple, but nothing keeps the tables consistent. *One big Species class with switch statements* — breaks OCP for each new species.

## Consequences
+ a new species is one factory class; + modules can't disagree. − extra indirection; − values are still expert estimates and must be validated on real ponds.
