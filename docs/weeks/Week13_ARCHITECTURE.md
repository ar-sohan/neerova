# Neerova — Architecture (Weeks 12–13)

## Consolidation
The full C4 model is in [`docs/C4_Model.md`](../C4_Model.md), every decision in
[`docs/ADR_Log.md`](../ADR_Log.md) (one file per ADR in `docs/adr/`), and the mini-ATAM review in
[`docs/Architecture_Review.md`](../Architecture_Review.md).

## Deployment strategy
| Change | Strategy | Why |
|---|---|---|
| Routine API release (bug fixes, new endpoints) | **Blue-green** behind the ALB | Instant switch and instant rollback; the API is stateless (ADR-009). |
| New planner version (prompt, model, strategy) | **Canary by pond** (`CanaryRouter`) 5 → 25 → 50 → 100 % | Risk is in *behaviour*, not crashes. Sticky per pond; automatic rollback when the canary's safety-intervention rate exceeds stable's by > 10 points. |
| Edge-box software | Staged OTA: 1 farm → 10 % → all | Physical devices; a bad update must not brick a farm overnight. |

## ADR-018 — Serverless only for bursty, stateless jobs · *Accepted (W13)*
**Context:** dusk planning is a once-a-day burst per farm; alert fan-out is spiky; MQTT ingestion and the edge loop are long-lived and latency-critical.
**Decision:** We will run the nightly planning batch (EventBridge → one invocation per farm) and alert fan-out (SQS batch with partial-failure reporting) as Lambda-style handlers over the same Facade/use cases; the API, MQTT ingestion and edge software stay on servers/devices.
**Alternatives:** *Everything serverless* — cold starts and connection limits hurt MQTT and WebSockets; 15-minute cap. *No serverless* — EC2 capacity idles 23 hours a day for the batch.
**Consequences:** + pay per farm-night; + a failing pond is isolated per invocation. − two deployment models to operate; − cold-start latency (acceptable for a batch).

## ADR-019 — Metric-driven canary for planner versions; blue-green for the API · *Accepted (W13)*
**Context:** a new planner can pass all tests yet behave worse on real ponds; API releases need zero downtime.
**Decision:** We will release planner versions to a sticky share of ponds and compare the **safety-intervention rate** (REPAIRED/REJECTED) against stable, rolling back automatically; API releases use blue-green.
**Alternatives:** *Big-bang release* — every pond exposed at once. *Canary by request* — the same pond would flip between planners each night, confounding the comparison.
**Consequences:** + bad planners are caught on a few ponds, with data; + the metric is the one the research cares about. − needs enough nights/ponds (minSamples) before a decision; − the safety layer, not the canary, remains the real protection.
