# ADR-006 — Replace conditionals with delegated behaviour

- **Status:** Accepted
- **Week:** 5
- **Source:** [Week05_ARCHITECTURE.md](../weeks/Week05_ARCHITECTURE.md)

## Context
the planner, plan lifecycle and feeding routines were accumulating mode flags and status checks; the research needs to swap control algorithms without editing the pipeline.

## Decision
We will use Strategy for control algorithms, State for the plan lifecycle, Observer for reactions to plan decisions, Command for actuation, and Template Method for feeding sessions.

## Alternatives
*Keep conditionals* — fewer classes now, but every new mode edits tested code. *A generic workflow engine* — powerful, but too heavy for a 4-person team.

## Consequences
+ new strategies/states/observers are new classes; + overrides are undoable and audited. − more classes and indirection; − observers run sequentially in-process (a slow observer delays the response) — addressed by the event broker in Week 6.
