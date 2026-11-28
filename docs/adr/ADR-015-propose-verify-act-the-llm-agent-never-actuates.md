# ADR-015 — Propose–verify–act: the LLM agent never actuates

- **Status:** Accepted
- **Week:** 11
- **Source:** [Week11_ARCHITECTURE.md](../weeks/Week11_ARCHITECTURE.md)

## Context
LLM agents are non-deterministic and can hallucinate; a wrong night plan can kill a pond's stock within hours.

## Decision
We will let the agent only propose a plan through read-only/what-if tools, under a step budget and an output schema guard; every proposal is verified by the deterministic SafetyChecker; any agent failure falls back to the local strategy.

## Alternatives
*Agent with an actuation tool and prompt-based safety rules* — rejected: prompts are not guarantees. *No agent (rules only)* — safe, but loses cost optimisation from weather, tariffs and pond history (the research question).

## Consequences
+ safety does not depend on model quality; + any model can be swapped behind `LlmClient`. − the agent cannot handle situations the safety rules don't model; − extra latency and cost per plan (bounded by budget, bulkhead and timeout).
