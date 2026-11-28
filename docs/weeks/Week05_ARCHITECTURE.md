# Neerova — Architecture (Week 5)

## Why these behavioural patterns here
| Pattern | Smell it removes | Quality attribute |
|---|---|---|
| Strategy | `if (mode === "timer") … else if …` in the planner | Maintainability; experiment design (swap baselines) |
| Observer | Use case calling alerts, analytics, feeding directly | Modifiability — new reactions without editing the use case |
| Command | Fire-and-forget relay switching | Auditability, safety (undo a wrong override) |
| Template Method | Each feeding routine re-implementing the DO check | Safety — the guard is fixed in the base class |
| State | Scattered status checks on `AerationPlan` | Reliability — illegal transitions are impossible |

## ADR-006 — Replace conditionals with delegated behaviour · *Accepted (W5)*
**Context:** the planner, plan lifecycle and feeding routines were accumulating mode flags and status checks; the research needs to swap control algorithms without editing the pipeline.
**Decision:** We will use Strategy for control algorithms, State for the plan lifecycle, Observer for reactions to plan decisions, Command for actuation, and Template Method for feeding sessions.
**Alternatives:** *Keep conditionals* — fewer classes now, but every new mode edits tested code. *A generic workflow engine* — powerful, but too heavy for a 4-person team.
**Consequences:** + new strategies/states/observers are new classes; + overrides are undoable and audited. − more classes and indirection; − observers run sequentially in-process (a slow observer delays the response) — addressed by the event broker in Week 6.
