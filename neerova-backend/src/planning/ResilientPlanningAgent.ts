import { Logger } from "../shared/types";
import { CircuitBreaker } from "../resilience/CircuitBreaker";
import { retry } from "../resilience/retry";
import { Bulkhead } from "../resilience/Bulkhead";
import { withTimeout } from "../resilience/timeout";
import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { PlanningAgent } from "./PlanningAgent";
// DESIGN FOR FAILURE (Week 6). Wraps the cloud planner with retry + a circuit breaker and degrades to a
// LOCAL planner when the cloud is down: cloud -> edge fallback. The safety layer checks whichever
// proposal comes back, so a degraded plan is never an unverified plan. Same PlanningAgent interface
// (a Decorator from Week 4), so the use case does not know resilience exists.
// Week 8: full stack per call = bulkhead -> circuit breaker -> timeout -> retry -> cloud planner.
export interface PlannerResilience { attempts?: number; timeoutMs?: number; bulkhead?: Bulkhead; }
export class ResilientPlanningAgent implements PlanningAgent {
  lastSource: "primary" | "fallback" = "primary";
  private readonly attempts: number;
  private readonly timeoutMs: number;
  private readonly bulkhead?: Bulkhead;
  constructor(private readonly primary: PlanningAgent, private readonly fallback: PlanningAgent, private readonly breaker: CircuitBreaker, private readonly logger?: Logger, opts: PlannerResilience | number = {}) {
    const o = typeof opts === "number" ? { attempts: opts } : opts;
    this.attempts = o.attempts ?? 2; this.timeoutMs = o.timeoutMs ?? 3000; this.bulkhead = o.bulkhead;
  }
  get name(): string { return this.lastSource === "primary" ? this.primary.name : `${this.fallback.name} (fallback)`; }
  async propose(ctx: PlanningContext): Promise<AerationSlot[]> {
    try {
      const core = () => this.breaker.execute(() => withTimeout(() => retry(async () => this.primary.propose(ctx), { attempts: this.attempts, baseDelayMs: 5 }), this.timeoutMs));
      const slots = await (this.bulkhead ? this.bulkhead.execute(core) : core());
      this.lastSource = "primary";
      return slots;
    } catch (err) {
      this.lastSource = "fallback";
      this.logger?.warn("planner.fallback", { breaker: this.breaker.current, reason: err instanceof Error ? err.message : String(err) });
      return this.fallback.propose(ctx);
    }
  }
}
