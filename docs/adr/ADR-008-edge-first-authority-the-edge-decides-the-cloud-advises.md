# ADR-008 — Edge-first authority: the edge decides, the cloud advises

- **Status:** Accepted
- **Week:** 6
- **Source:** [Week06_ARCHITECTURE.md](../weeks/Week06_ARCHITECTURE.md)

## Context
farms lose internet at night; a cloud-only controller would leave ponds unaerated.

## Decision
We will push every approved schedule to the farm's edge box, which runs it locally; the cloud only proposes and records. If the push fails, the plan is not considered active.

## Alternatives
*Cloud sends each on/off command live* — simplest, but one outage = fish kill. *Fully autonomous edge with no cloud* — loses weather data, fleet learning and remote support.

## Consequences
+ aeration survives cloud and network outages; + the cloud plan store never claims a plan that isn't running (saga). − edge boxes need their own storage, updates and monitoring; − two places hold schedule state.
