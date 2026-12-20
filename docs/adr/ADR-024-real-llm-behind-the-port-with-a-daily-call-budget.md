# ADR-024 — A real LLM behind the LlmClient port, with a daily call budget

- **Status:** Accepted
- **Week:** 16
- **Source:** [Week16_ARCHITECTURE.md](../weeks/Week16_ARCHITECTURE.md)
- **Builds on:** ADR-015 (propose–verify–act), ADR-016 (autonomy modes), ADR-019 (canary)

## Context
The planning agent ran on `HeuristicLlm`, a deterministic stand-in. The research question (can an agent plan cheaper than heuristics, safely?) needs a real model. Real models cost money per call, take seconds per step, change between versions and can be manipulated by text in their inputs.

## Decision
We will add `OpenAiCompatibleLlm`, one adapter for any provider that speaks the common chat-completions HTTP API (hosted services and local servers such as Ollama), selected by `NEEROVA_LLM_PROVIDER=openai-compatible` plus base URL, key and model name. It sends temperature 0, a ReAct system prompt that says tool results are data, and a stop sequence so the model cannot invent observations. It is always wrapped in `BudgetedLlm` (a hard daily call limit). The planner timeout defaults to 90 s for a real model. Roll-out: SHADOW mode first, then a 5 % canary, judged on the safety-intervention rate and cost against the 208 BDT/night baseline.

## Alternatives
*One adapter per vendor SDK*: more dependencies and more code for the same request. *Fine-tune a model now*: no field data yet. *Let the model call actuators directly*: rejected by ADR-015, and still rejected.

## Consequences
+ Switching models is configuration, not code; the agent, tools, guard, fallback and safety layer are unchanged and still tested deterministically. + A budget overrun, timeout or provider outage degrades to the local strategy planner, never to "no plan". − Real-model results are not repeatable, so they are evaluated by experiment (canary metrics), not by unit tests. − Prompts and tool outputs leave the farm network; no personal data is included in them.
