# Neerova Backend — Week 4 (Structural Design Patterns)

`v0.4.0-week4` · branch `feature/week-04-structural-patterns`

Builds on Weeks 1–3. Week 4 adds the five GoF **structural** patterns as real changes to the codebase —
all of them favour composition over inheritance.

## Run it
```bash
cd neerova-backend
npm install
npm test       # 49 tests
npm run demo   # Adapter -> Facade -> Composite cost tree -> Proxy stats
npm start
```
```bash
curl -X POST localhost:3000/ponds/pond_02/plans -H 'content-type: application/json' -d '{"freshReading":true}'
curl localhost:3000/plans/plan_0001/cost-breakdown
```
Watch the server log: `reading_cache.miss` (Proxy) and `channel.send` (Decorator) appear in the normal flow.

## Lecture → code map (Week 4)
| Pattern | Where | What it does in Neerova |
|---|---|---|
| **Adapter** | `sensors/LegacyProbeAdapter.ts` (+ `LegacyProbeSdk`, `SensorPort`) | A vendor probe some farms already own reports `"O2%=92.0;T(F)=86.0;PH=7.60"`. The adapter turns it into a `WaterReading` in mg/L and °C (oxygen solubility curve). Changes the interface. |
| **Facade** | `app/NightAerationFacade.ts` | `planTonight()` = probe → record reading → propose/verify/act; `costBreakdown()` builds the tree. `PlanController` now talks to one object. |
| **Proxy** | `monitoring/CachingReadingProxy.ts` | Same `ReadingRepository` interface; serves `latest()` from memory (the Redis role, AP data), writes through on `append()`. Controls access. |
| **Decorator** | `alerts/ChannelDecorators.ts` | `LoggingChannel(RetryingChannel(BanglaPrefixChannel(sms)))` — stackable behaviour, same interface, no subclass explosion. |
| **Composite** | `energy/CostBreakdown.ts` | Night → peak/off-peak → hour → aerator line items; `amount()` recurses. Exposed at `GET /plans/:id/cost-breakdown`. |

**Exam tip applied:** the probe wrapper *changes the interface* → Adapter. The reading cache keeps the
interface and *guards access* → Proxy. The channel wrappers keep the interface and *add behaviour* → Decorator.

## What changed from Week 3
- `POST /ponds/:id/plans` accepts `{ "freshReading": true }` to probe the pond first (through the Facade).
- `TariffPolicy` gained `rateFor(hour)` / `isPeak(hour)`; quotes now round per aerator-hour so the quote and the Composite tree always match to the poisha.
- SMS alerts get a Bangla heading ("নীরোভা সতর্কতা") via a decorator.
