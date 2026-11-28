# Neerova Backend — Week 11 (Agentic AI & AI Pipelines)

`v0.11.0-week11` · branch `feature/week-11-agentic-ai`

Builds on Weeks 1–10. Week 11 replaces the cloud planner's fixed strategy with a real **agent loop**
(perceive → reason → act through tools) and adds a **RAG farmer advisor** — both wrapped in guardrails.
This is the heart of Neerova's research claim: *the agent proposes, deterministic code verifies.*

## Run it
```bash
cd neerova-backend
npm install
npm test          # 117 tests
npm run demo      # agent trace, SUPERVISED confirmation, advisor Q&A — then Weeks 3–10
NEEROVA_AUTONOMY=SUPERVISED npm start
```
```bash
curl -X POST localhost:3000/ponds/pond_01/readings -H 'content-type: application/json' -d '{"dissolvedOxygenMgL":7,"temperatureC":30,"ph":7.5}'
curl -X POST localhost:3000/ponds/pond_01/plans -H 'content-type: application/json' -d '{}'
curl localhost:3000/agent/trace
curl -X POST localhost:3000/plans/plan_0001/confirm
curl -X POST localhost:3000/plans/plan_0001/activate
curl -X POST localhost:3000/advisor -H 'content-type: application/json' -d '{"question":"My fish are gasping, oxygen is low"}'
```

## Lecture → code map (Week 11)
| Topic | Where | Neerova use |
|---|---|---|
| **Request–response → agentic** | `ai/ReActPlanningAgent.ts` | Implements the same `PlanningAgent` interface as Week 1's planner; the rest of the system did not change. |
| **ReAct loop** | `ai/ReActPlanningAgent.ts`, `ai/LlmClient.ts` | Thought → `Action: tool[input]` → Observation → … → `Final Answer: {"slots":[…]}`. `HeuristicLlm` is a deterministic stand-in that speaks the protocol; a hosted LLM plugs into `LlmClient`. |
| **Tools (least privilege)** | `ai/Tool.ts`, `ai/planningTools.ts` | `recall_episodes`, `get_conditions`, `forecast_do` (what-if), `quote_cost`. **No actuation tool exists**; an attempt to call one fails (`Unknown tool`). |
| **Memory** | `ai/Memory.ts` | Episodic: past nights per pond (fed by plan events) — after repaired nights the agent starts aeration earlier. Short-term: advisor conversation window per session. |
| **Guardrails** | `ai/Guardrails.ts` | Step budget (8), `PlanOutputGuard` (JSON shape/ranges), the SafetyChecker (final, physics-based), advisor `InputGuard` (prompt injection, card/NID numbers) and `OutputGuard` (credentials, chemical dosing). |
| **Human-in-the-loop** | `ai/AutonomyMode.ts`, `ActivatePlanUseCase` | `SHADOW` (record only), `SUPERVISED` (farmer confirms via `POST /plans/:id/confirm`), `AUTONOMOUS`. Switchable at runtime. |
| **RAG** | `ai/Rag.ts`, `ai/knowledgeBase.ts`, `ai/AdvisorAgent.ts` | Retrieve → ground → cite sources; escalate to the extension officer when nothing relevant is found. |
| **Multi-agent (orchestrator–worker)** | `ai/Supervisor.ts` | Routes to water-quality, feeding or account specialists; general fallback. |
| **Tracing** | `GET /agent/trace` | Full Thought/Action/Observation transcript of the last planning run. |

## Failure handling, end to end
LLM loops → step budget → `StepBudgetExceeded` → `ResilientPlanningAgent` falls back to the local strategy
→ SafetyChecker still verifies. Malformed answer → `GuardrailViolation` → same fallback. LLM API down →
circuit breaker (W6) → same fallback. In every case the farmer still gets a verified plan.
