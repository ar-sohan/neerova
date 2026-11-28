# ADR-000 — Polyglot persistence by CAP class

- **Status:** Accepted
- **Week:** 1
- **Source:** [Week01_ARCHITECTURE.md](../weeks/Week01_ARCHITECTURE.md)

## Context
some data must never be wrong (an approved plan, the actuation command log, payments); other data must always be readable even during a partition (latest sensor readings).

## Decision
approved plans, command log, payments → **CP** (PostgreSQL). Latest readings → **AP** (Redis). In Week 1 both are in-memory implementations of the same repository interfaces.

## Consequences
+ each store fits its data; + swapping in real stores changes only the composition root. − two stores to operate; − readings may be briefly stale, which the sensor-health rule accounts for.
