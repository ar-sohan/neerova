# Neerova — Architecture (Week 4)

## Wrappers and the layering rule
Adapter, Proxy and Decorator all present an interface the callers already depend on (`SensorPort`,
`ReadingRepository`, `AlertChannel`). Swapping a concrete class for its wrapper happens only in
`container.ts`, so no caller changes and the dependency rule never bends.

```
PlanController ──▶ NightAerationFacade ──▶ SensorPort ◀── LegacyProbeAdapter ──▶ LegacyProbeSdk
                         │                                   (Adapter)
                         ├──▶ RecordReadingUseCase ──▶ WaterQualityService ──▶ ReadingRepository ◀── CachingReadingProxy ──▶ InMemoryReadingRepository
                         ├──▶ PlanNightAerationUseCase ──▶ AlertDispatcher ──▶ AlertChannelFactory ──▶ Logging(Retrying(channel))
                         └──▶ buildCostBreakdown (Composite)
```

## ADR-005 — Wrappers preserve the wrapped interface · *Accepted (W4)*
**Context:** we need unit conversion for legacy probes, a latest-reading cache, retries/logging on alerts and a simple entry point for planning — without editing existing callers.
**Decision:** We will use an Adapter where the interface differs (vendor probe), a Proxy for access control/caching (readings), Decorators for stackable cross-cutting behaviour (alert channels) and a Facade as the single entry point for planning.
**Alternatives:** *Edit each service to add caching/retries* — duplicates logic and violates OCP. *Inheritance (`RetryingSmsChannel extends SmsChannel`)* — 2ⁿ subclasses for n behaviours.
**Consequences:** + behaviour is added by wiring, each wrapper is unit-tested alone; + legacy hardware is supported without touching the domain. − more small classes; − wrapper order matters (retry inside logging logs once per alert, not per attempt) and is documented in the container.
