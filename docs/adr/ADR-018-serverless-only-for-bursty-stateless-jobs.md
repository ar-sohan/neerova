# ADR-018 — Serverless only for bursty, stateless jobs

- **Status:** Accepted
- **Week:** 13
- **Source:** [Week13_ARCHITECTURE.md](../weeks/Week13_ARCHITECTURE.md)

## Context
dusk planning is a once-a-day burst per farm; alert fan-out is spiky; MQTT ingestion and the edge loop are long-lived and latency-critical.

## Decision
We will run the nightly planning batch (EventBridge → one invocation per farm) and alert fan-out (SQS batch with partial-failure reporting) as Lambda-style handlers over the same Facade/use cases; the API, MQTT ingestion and edge software stay on servers/devices.

## Alternatives
*Everything serverless* — cold starts and connection limits hurt MQTT and WebSockets; 15-minute cap. *No serverless* — EC2 capacity idles 23 hours a day for the batch.

## Consequences
+ pay per farm-night; + a failing pond is isolated per invocation. − two deployment models to operate; − cold-start latency (acceptable for a batch).
