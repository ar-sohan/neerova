# Neerova — Architecture (Week 10)

## Device – edge – cloud
```
ESP32 pond node ──telemetry (QoS0)──▶ Mosquitto on edge box ──▶ EdgeProcessor ──(filtered, buffered)──▶ cloud ingest ──▶ RecordReadingUseCase
      ▲   reflex: DO<2.5 → aerators on                 │  critical DO → cmd (QoS2) within ms
      └──────────────── cmd / schedule ◀───────────────┘
```
Latency- and safety-critical work runs at the edge or on the node; heavy, aggregate and historical work
(planning with weather, analytics, the ledger, billing) runs in the cloud.

## Centralised vs decentralised — the honest verdict for Neerova
| Need | Blockchain? | What we use |
|---|---|---|
| Tamper-evident record of what the system decided and what humans overrode | Not required: one operator (Neerova) writes, many parties read | Hash chain (`DecisionLedger`), publish the head hash periodically |
| Matching, live readings, control | Never — tens of tx/s, seconds of latency | MQTT + PostgreSQL/Redis |
| Export traceability shared by mutually distrusting firms (farm → processor → buyer) | Possibly, later | Revisit if/when an export partner requires it |

## ADR-013 — Hash-chained decision log instead of a blockchain · *Accepted (W10)*
**Context:** after a fish kill, farmers, insurers or extension officers may dispute what the system decided. They need evidence that the log was not edited afterwards.
**Decision:** We will append every plan verdict, activation and manual override to a SHA-256 hash chain and expose `verify()`; the head hash can be published (SMS to the farmer, or a public notice) so later edits are detectable.
**Alternatives:** *Public/permissioned blockchain* — tamper-evidence plus distributed trust, but we have a single writer, rural connectivity, and throughput/latency we don't need; consensus adds cost with no benefit. *Plain append-only table* — no evidence against an insider with DB access.
**Consequences:** + most of a blockchain's audit benefit at near-zero cost; + verification is offline-capable. − a single operator could rewrite the whole chain and re-hash it (mitigated by publishing head hashes); − not suitable if multiple organisations must write.

## ADR-014 — Shared MQTT contract with QoS by message type · *Accepted (W10)*
**Context:** pond nodes, the edge box, the simulator and the cloud are built by different members and must interoperate.
**Decision:** We will use `farm/{farmId}/pond/{pondId}/{telemetry|cmd|state|alert}` topics; telemetry QoS 0, state/alert QoS 1, commands QoS 2 **and** a `commandId` so consumers are idempotent.
**Alternatives:** *HTTP polling from nodes* — battery and data cost, higher latency. *CoAP* — lighter, but fewer brokers/tools on the Pi and AWS.
**Consequences:** + producers and consumers are decoupled; the simulator is a drop-in for real nodes. − a broker to run on every edge box; − QoS 2 is slow on poor links, so we keep commands rare (schedules, not per-minute toggles).
