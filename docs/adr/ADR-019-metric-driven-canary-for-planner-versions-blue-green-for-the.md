# ADR-019 — Metric-driven canary for planner versions; blue-green for the API

- **Status:** Accepted
- **Week:** 13
- **Source:** [Week13_ARCHITECTURE.md](../weeks/Week13_ARCHITECTURE.md)

## Context
a new planner can pass all tests yet behave worse on real ponds; API releases need zero downtime.

## Decision
We will release planner versions to a sticky share of ponds and compare the **safety-intervention rate** (REPAIRED/REJECTED) against stable, rolling back automatically; API releases use blue-green.

## Alternatives
*Big-bang release* — every pond exposed at once. *Canary by request* — the same pond would flip between planners each night, confounding the comparison.

## Consequences
+ bad planners are caught on a few ponds, with data; + the metric is the one the research cares about. − needs enough nights/ponds (minSamples) before a decision; − the safety layer, not the canary, remains the real protection.
