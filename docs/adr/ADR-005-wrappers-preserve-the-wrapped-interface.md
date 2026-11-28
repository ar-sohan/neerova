# ADR-005 — Wrappers preserve the wrapped interface

- **Status:** Accepted
- **Week:** 4
- **Source:** [Week04_ARCHITECTURE.md](../weeks/Week04_ARCHITECTURE.md)

## Context
we need unit conversion for legacy probes, a latest-reading cache, retries/logging on alerts and a simple entry point for planning — without editing existing callers.

## Decision
We will use an Adapter where the interface differs (vendor probe), a Proxy for access control/caching (readings), Decorators for stackable cross-cutting behaviour (alert channels) and a Facade as the single entry point for planning.

## Alternatives
*Edit each service to add caching/retries* — duplicates logic and violates OCP. *Inheritance (`RetryingSmsChannel extends SmsChannel`)* — 2ⁿ subclasses for n behaviours.

## Consequences
+ behaviour is added by wiring, each wrapper is unit-tested alone; + legacy hardware is supported without touching the domain. − more small classes; − wrapper order matters (retry inside logging logs once per alert, not per attempt) and is documented in the container.
