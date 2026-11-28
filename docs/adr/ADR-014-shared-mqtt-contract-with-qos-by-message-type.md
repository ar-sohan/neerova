# ADR-014 — Shared MQTT contract with QoS by message type

- **Status:** Accepted
- **Week:** 10
- **Source:** [Week10_ARCHITECTURE.md](../weeks/Week10_ARCHITECTURE.md)

## Context
pond nodes, the edge box, the simulator and the cloud are built by different members and must interoperate.

## Decision
We will use `farm/{farmId}/pond/{pondId}/{telemetry|cmd|state|alert}` topics; telemetry QoS 0, state/alert QoS 1, commands QoS 2 **and** a `commandId` so consumers are idempotent.

## Alternatives
*HTTP polling from nodes* — battery and data cost, higher latency. *CoAP* — lighter, but fewer brokers/tools on the Pi and AWS.

## Consequences
+ producers and consumers are decoupled; the simulator is a drop-in for real nodes. − a broker to run on every edge box; − QoS 2 is slow on poor links, so we keep commands rare (schedules, not per-minute toggles).
