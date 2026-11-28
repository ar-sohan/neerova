# Neerova Backend — Week 2 (Foundational Styles: Layered + MVC)

`v0.2.0-week2` · branch `feature/week-02-layered-mvc`

Builds on the Week 1 SOLID core. Week 2 puts a **layered architecture** and an **Express MVC API** in front
of it, moves all wiring into one **composition root**, and draws the **C4 Level 1** context diagram.

## Run it
```bash
cd neerova-backend
npm install
npm test       # 30 tests, incl. HTTP + layering fitness test
npm run demo   # scenarios through the composition root
npm start      # http://localhost:3000
```
```bash
curl localhost:3000/health
curl -X POST localhost:3000/ponds/pond_01/readings -H 'content-type: application/json' \
  -d '{"sensorId":"node_01","dissolvedOxygenMgL":7,"temperatureC":30,"ph":7.5}'
curl -X POST localhost:3000/ponds/pond_01/plans -H 'content-type: application/json' -d '{}'
curl localhost:3000/ponds/pond_01/feeding/ration
```

## API (v0.2)
| Method | Path | Controller → application layer |
|---|---|---|
| GET | `/health` | HealthController |
| GET | `/farms/:farmId/ponds` | PondController → PondRepository |
| GET | `/ponds/:pondId` | PondController |
| GET | `/ponds/:pondId/feeding/ration` | PondController → `FeedScheduler` (ISP) |
| POST | `/ponds/:pondId/readings` | ReadingController → RecordReadingUseCase |
| GET | `/ponds/:pondId/readings/latest` | ReadingController → WaterQualityService |
| POST | `/ponds/:pondId/plans` | PlanController → PlanNightAerationUseCase |
| GET | `/plans/:planId` | PlanController → PlanReader |

## Lecture → code map (Week 2)
| Topic | Where |
|---|---|
| **N-tier layering** | `http/` (presentation) → `app/` (application) → domain modules → in-memory infrastructure |
| **MVC** | Model = domain modules; Controller = `http/controllers/*` (thin: parse → delegate → serialise); View = JSON from `http/dto/*` |
| **No fat controllers** | Controllers contain no rules; `PlanController` only calls `PlanNightAerationUseCase.execute()` |
| **Composition root** | `composition/container.ts` — the only file naming concretes; `main.ts` just starts the server |
| **Layer rule enforced** | `test/layering.test.ts` fails the build if a domain/app file imports `http/` or `express` |
| **Domain errors → HTTP** | `shared/errors.ts` (`ValidationError` 400, `NotFoundError` 404, `UnavailableError` 409) mapped once in `errorHandler` |
| **C4 L1** | `ARCHITECTURE.md` |

## What changed from Week 1
- Plain `Error`s in services and use cases became typed `AppError`s (no Express import needed).
- The demo moved from `main.ts` to `demo.ts`; `main.ts` now starts the HTTP server.
- New: `NullLogger` (set `NEEROVA_LOG=off`) for quiet tests.
