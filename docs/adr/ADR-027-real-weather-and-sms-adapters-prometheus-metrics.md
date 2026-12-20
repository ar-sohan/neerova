# ADR-027 — Real weather and SMS adapters; Prometheus metrics

- **Status:** Accepted
- **Week:** 16
- **Source:** [Week16_ARCHITECTURE.md](../weeks/Week16_ARCHITECTURE.md)

## Context
Weather and SMS were simulators; metrics were only readable as JSON. These are the integrations with free tiers or trials that a pilot can use; FCM push and bKash checkout need business accounts and merchant approval.

## Decision
We will add `OpenWeatherMapApi` (5-day/3-hour forecast; average temperature of the next 12 hours, overcast at ≥ 70 % cloud) behind `WeatherPort`, with farm coordinates from `NEEROVA_FARM_LOCATIONS`, and `TwilioSmsChannel` (Messages API, form-encoded, Basic auth) behind `AlertChannel`, used for alerts and OTP codes. Both are selected by environment variables and keep all earlier decorators (caching, retries, Bangla prefix, logging). We will also expose `GET /metrics/prometheus` in the Prometheus text format. FCM and bKash stay stand-ins until accounts exist.

## Alternatives
*Call the APIs directly from services*: would break the ports and the tests. *A metrics SDK (prom-client)*: a fine choice later; the text format is simple enough to produce from our registry.

## Consequences
+ A pilot farm can get real forecasts and real SMS by setting keys, with no code change. + Any Prometheus-compatible tool can scrape and alert on Neerova. − Real SMS costs money per message; a Twilio trial only sends to verified numbers. − Without farm coordinates, real weather cannot be used (the planner then continues without weather, as before).
