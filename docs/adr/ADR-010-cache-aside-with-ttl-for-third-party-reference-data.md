# ADR-010 — Cache-aside with TTL for third-party reference data

- **Status:** Accepted
- **Week:** 9
- **Source:** [Week09_ARCHITECTURE.md](../weeks/Week09_ARCHITECTURE.md)

## Context
at dusk every pond plans at once; OpenWeatherMap is rate-limited and billed per call; weather changes slowly.

## Decision
We will cache tonight's weather per farm with cache-aside and a 30-minute TTL, as a decorator over `WeatherPort`, recording hit/miss metrics.

## Alternatives
*Write-through* — we don't write weather. *No cache* — N calls per farm per night, rate-limit risk. *Cache without TTL* — stale forecasts forever.

## Consequences
+ one call per farm per window; + planning still works if the API fails (weather is optional and the rule stays pessimistic). − up to 30 min staleness; − an in-process cache is per instance (moves to Redis when we scale out).
