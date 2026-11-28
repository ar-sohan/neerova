# Neerova — Architecture (Week 11)

## Where the agent sits
```
RemotePlannerClient ──▶ ReActPlanningAgent ──▶ LlmClient (hosted LLM | HeuristicLlm)
      ▲                        │  tools (read-only / what-if): recall_episodes, get_conditions, forecast_do, quote_cost
      │                        └─▶ PlanOutputGuard
ResilientPlanningAgent (bulkhead → breaker → timeout → retry; fallback = local strategy)
      │
PlanNightAerationUseCase ──▶ SafetyChecker (deterministic, final authority) ──▶ plan APPROVED/REPAIRED/REJECTED
      │                                                                              │
      └── events ──▶ EpisodicMemory, DecisionLedger, metrics, farmer alerts           └── ActivatePlanUseCase: autonomy mode gate → saga
```

## ADR-015 — Propose–verify–act: the LLM agent never actuates · *Accepted (W11)*
**Context:** LLM agents are non-deterministic and can hallucinate; a wrong night plan can kill a pond's stock within hours.
**Decision:** We will let the agent only propose a plan through read-only/what-if tools, under a step budget and an output schema guard; every proposal is verified by the deterministic SafetyChecker; any agent failure falls back to the local strategy.
**Alternatives:** *Agent with an actuation tool and prompt-based safety rules* — rejected: prompts are not guarantees. *No agent (rules only)* — safe, but loses cost optimisation from weather, tariffs and pond history (the research question).
**Consequences:** + safety does not depend on model quality; + any model can be swapped behind `LlmClient`. − the agent cannot handle situations the safety rules don't model; − extra latency and cost per plan (bounded by budget, bulkhead and timeout).

## ADR-016 — Autonomy modes for human-in-the-loop rollout · *Accepted (W11)*
**Context:** farmers must trust the system before it controls their aerators; researchers need shadow-mode comparisons.
**Decision:** We will gate activation by `SHADOW` / `SUPERVISED` / `AUTONOMOUS`, configurable per deployment and switchable at runtime; supervised plans require an explicit farmer confirmation, which is recorded.
**Alternatives:** *Always autonomous* — fastest, but no trust-building and no clean baseline. *Always supervised* — fails at 2 a.m. when the farmer is asleep.
**Consequences:** + safe staged rollout (shadow → supervised → autonomous); + clean data for the field trial. − supervised plans can miss activation if the farmer doesn't respond (the pond-node reflex still protects the stock).

## ADR-017 — RAG advisor with orchestrator–worker routing and guardrails · *Accepted (W11)*
**Context:** farmers ask practical questions at night; answers must be correct, local and traceable, and the chat must not leak data or give dangerous chemical doses.
**Decision:** We will answer only from an officer-maintained knowledge base (retrieve → ground → cite), route questions to specialist advisors via a supervisor, and wrap the whole advisor in input/output guardrails; unknown topics are escalated, not invented.
**Alternatives:** *Fine-tuned model* — expensive to update, no citations. *Free-form LLM chat* — hallucination and liability risk.
**Consequences:** + editable knowledge without retraining; + every answer cites a KB entry. − keyword retrieval misses paraphrases (embeddings + pgvector later); − the KB must be maintained.
