# Neerova Backend — Week 10 (Decentralised Architectures & IoT)

`v0.10.0-week10` · branch `feature/week-10-iot-decentralised`

Builds on Weeks 1–9. Week 10 models the **device → edge → cloud** path with the shared MQTT topic
contract, completes the three-tier fallback (cloud → edge → pond-node reflex), and adds a tamper-evident
decision log — with an honest look at whether Neerova needs a blockchain.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 105 tests
npm run demo    # edge filtering, offline buffering, local reaction, ledger — then Weeks 3–9
npm start
curl localhost:3000/ledger/verify
curl localhost:3000/ponds/pond_01/decisions
```

## Lecture → code map (Week 10)
| Topic | Where | Neerova use |
|---|---|---|
| **MQTT pub/sub** | `iot/TopicBroker.ts`, `iot/MqttTopics.ts` | Topics `farm/{farmId}/pond/{pondId}/telemetry|cmd|state|alert`, `+`/`#` wildcards. QoS: telemetry 0, alert/state 1, cmd 2 (+ `commandId`). |
| **Device tier** | `iot/PondNode.ts` | ESP32 simulator. **Reflex** (no network): DO < 2.5 → all aerators on; dead probe → night timer. Idempotent command handling. |
| **Edge tier** | `iot/EdgeProcessor.ts` | Raspberry Pi: (1) local command within ms on critical DO, (2) 0.2 mg/L deadband + 10-min heartbeat to save 3G data, (3) offline buffer, flush on reconnect. |
| **Cloud tier** | `iot/TelemetryIngest.ts` | Wire format → `WaterReading` → `RecordReadingUseCase` (validation, alerts). Dead-probe samples are logged, never stored as fake values. |
| **Blockchain ideas** | `ledger/HashChain.ts`, `ledger/DecisionLedger.ts` | Every plan verdict, activation and manual override is hash-chained; editing any past entry is detected (`firstInvalid`). `GET /ledger/verify`, `GET /ponds/:id/decisions`. |

## Fallback tiers, now complete
| Tier | Where it runs | Needs | Behaviour |
|---|---|---|---|
| 1 Cloud | AWS | internet | LLM/cloud planner proposes; safety layer verifies (W1, W6) |
| 2 Edge | Raspberry Pi | farm LAN | local strategy planner (W6), local critical-DO command (W10), stored schedule (ADR-008) |
| 3 Pond node | ESP32 | nothing | reflex on low DO, timer when the probe is dead (W10) |
