# ADR-016 — Autonomy modes for human-in-the-loop rollout

- **Status:** Accepted
- **Week:** 11
- **Source:** [Week11_ARCHITECTURE.md](../weeks/Week11_ARCHITECTURE.md)

## Context
farmers must trust the system before it controls their aerators; researchers need shadow-mode comparisons.

## Decision
We will gate activation by `SHADOW` / `SUPERVISED` / `AUTONOMOUS`, configurable per deployment and switchable at runtime; supervised plans require an explicit farmer confirmation, which is recorded.

## Alternatives
*Always autonomous* — fastest, but no trust-building and no clean baseline. *Always supervised* — fails at 2 a.m. when the farmer is asleep.

## Consequences
+ safe staged rollout (shadow → supervised → autonomous); + clean data for the field trial. − supervised plans can miss activation if the farmer doesn't respond (the pond-node reflex still protects the stock).
