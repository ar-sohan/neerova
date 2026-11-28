# Neerova Backend — Weeks 12–13 (Documentation, Architecture Review & Consolidation)

`v0.13.0-week13` · branch `feature/week-12-13-review-deployment`

Final consolidation of the running project. Week 12 = documentation (C4 L1–L3, ADR log, project
checkpoint); Week 13 = architecture review (mini-ATAM), serverless and zero-downtime deployment.

## Run it
```bash
cd neerova-backend
npm install
npm test        # 126 tests
npm run compare # simulated planner comparison used in the architecture review
npm run demo    # every week's patterns, newest first
npm start
curl localhost:3000/deploy/canary
```

## Lecture → code / docs map
| Topic | Where |
|---|---|
| **C4 L1–L3 as code (Mermaid)** | [`docs/C4_Model.md`](../C4_Model.md) |
| **ADR log (Nygard format, statuses)** | [`docs/ADR_Log.md`](../ADR_Log.md), one file each in `docs/adr/` |
| **Golden thread** (quality need → decision → pattern → ADR → component) | `docs/C4_Model.md` §4 |
| **Architecture review (mini-ATAM)** | [`docs/Architecture_Review.md`](../Architecture_Review.md) |
| **Serverless / FaaS** | `src/serverless/handlers.ts` — `nightlyPlanningHandler` (EventBridge, one call per farm), `alertFanoutHandler` (SQS, partial batch failures) |
| **Canary release** | `src/deploy/CanaryRouter.ts`, `CanaryPlanningAgent.ts` — sticky by pond, automatic rollback on the safety-intervention rate; `GET/POST /deploy/canary` |
| **Blue-green** | `ARCHITECTURE.md` deployment table (ALB target-group switch; the API is stateless) |
| **Final presentation** | [`docs/Final_Presentation_Outline.md`](../Final_Presentation_Outline.md) |
