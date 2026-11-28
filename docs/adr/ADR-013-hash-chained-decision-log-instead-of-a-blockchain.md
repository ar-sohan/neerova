# ADR-013 — Hash-chained decision log instead of a blockchain

- **Status:** Accepted
- **Week:** 10
- **Source:** [Week10_ARCHITECTURE.md](../weeks/Week10_ARCHITECTURE.md)

## Context
after a fish kill, farmers, insurers or extension officers may dispute what the system decided. They need evidence that the log was not edited afterwards.

## Decision
We will append every plan verdict, activation and manual override to a SHA-256 hash chain and expose `verify()`; the head hash can be published (SMS to the farmer, or a public notice) so later edits are detectable.

## Alternatives
*Public/permissioned blockchain* — tamper-evidence plus distributed trust, but we have a single writer, rural connectivity, and throughput/latency we don't need; consensus adds cost with no benefit. *Plain append-only table* — no evidence against an insider with DB access.

## Consequences
+ most of a blockchain's audit benefit at near-zero cost; + verification is offline-capable. − a single operator could rewrite the whole chain and re-hash it (mitigated by publishing head hashes); − not suitable if multiple organisations must write.
