import { Clock } from "../shared/types";
// CIRCUIT BREAKER (Week 6, rewritten in Week 14 in Neerova's own style).
//
// Think of the fuse box in a farmhouse. When a paddlewheel motor keeps shorting, the fuse trips so the
// whole house does not burn; after a while you try the switch once to see if the fault is gone.
//
//   CLOSED ──(consecutive failures reach failureThreshold)──▶ OPEN
//   OPEN   ──(cooldownMs has passed; next call is a trial)──▶ HALF_OPEN
//   HALF_OPEN ──(trial succeeds)──▶ CLOSED      HALF_OPEN ──(trial fails)──▶ OPEN (cool-down restarts)
//
// While OPEN every call fails immediately with CircuitOpenError, so callers (ResilientPlanningAgent,
// ResilientPaymentGateway) switch to their fallback in microseconds instead of waiting on a dead service.
// Only one trial runs at a time in HALF_OPEN; concurrent callers are refused until it settles.
export type BreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export class CircuitOpenError extends Error {
  constructor(readonly retryInMs: number) {
    super(`Circuit breaker is OPEN (next trial in ${Math.max(0, retryInMs)} ms)`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  failureThreshold: number;   // consecutive failures that trip the breaker
  cooldownMs: number;         // how long to stay OPEN before allowing one trial call
  /** Optional: which errors count as the dependency failing (default: every error). */
  isFailure?: (err: unknown) => boolean;
}

export interface BreakerStats { state: BreakerState; consecutiveFailures: number; trips: number; rejected: number; }
export type StateListener = (from: BreakerState, to: BreakerState) => void;

export class CircuitBreaker {
  private state: BreakerState = "CLOSED";
  private consecutiveFailures = 0;
  private openUntil = 0;
  private trialInFlight = false;
  private trips = 0;
  private rejected = 0;
  private readonly listeners: StateListener[] = [];

  constructor(private readonly opts: CircuitBreakerOptions, private readonly clock: Clock = { now: () => new Date() }) {
    if (opts.failureThreshold < 1) throw new Error("failureThreshold must be at least 1");
    if (opts.cooldownMs < 0) throw new Error("cooldownMs cannot be negative");
  }

  /** The state as of now (an OPEN breaker whose cool-down has passed reports HALF_OPEN). */
  get current(): BreakerState {
    if (this.state === "OPEN" && this.now() >= this.openUntil) return "HALF_OPEN";
    return this.state;
  }

  onStateChange(listener: StateListener): void { this.listeners.push(listener); }

  stats(): BreakerStats {
    return { state: this.current, consecutiveFailures: this.consecutiveFailures, trips: this.trips, rejected: this.rejected };
  }

  async execute<T>(action: () => Promise<T>): Promise<T> {
    this.admit();                       // throws CircuitOpenError when the call must not go through
    const isTrial = this.state === "HALF_OPEN";
    if (isTrial) this.trialInFlight = true;
    try {
      const value = await action();
      this.recordSuccess();
      return value;
    } catch (err) {
      const counts = this.opts.isFailure ? this.opts.isFailure(err) : true;
      if (counts) this.recordFailure(); else if (isTrial) this.recordSuccess(); // a "not our fault" error proves the service answers
      throw err;
    } finally {
      if (isTrial) this.trialInFlight = false;
    }
  }

  private admit(): void {
    if (this.state === "CLOSED") return;
    if (this.state === "OPEN") {
      if (this.now() < this.openUntil) { this.rejected++; throw new CircuitOpenError(this.openUntil - this.now()); }
      this.moveTo("HALF_OPEN");
    }
    if (this.trialInFlight) { this.rejected++; throw new CircuitOpenError(0); } // HALF_OPEN: one trial at a time
  }

  private recordSuccess(): void {
    this.consecutiveFailures = 0;
    if (this.state !== "CLOSED") this.moveTo("CLOSED");
  }

  private recordFailure(): void {
    this.consecutiveFailures++;
    if (this.state === "HALF_OPEN" || this.consecutiveFailures >= this.opts.failureThreshold) this.trip();
  }

  private trip(): void {
    this.trips++;
    this.openUntil = this.now() + this.opts.cooldownMs;
    this.moveTo("OPEN");
  }

  private moveTo(next: BreakerState): void {
    const prev = this.state;
    if (prev === next) return;
    this.state = next;
    for (const l of this.listeners) l(prev, next);
  }

  private now(): number { return this.clock.now().getTime(); }
}
