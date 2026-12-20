import { test } from "node:test";
import assert from "node:assert/strict";
import { CircuitBreaker, CircuitOpenError, BreakerState } from "../src/resilience/CircuitBreaker";

// A hand-cranked clock: time only moves when the test says so.
class ManualClock {
  private t = Date.parse("2026-12-01T18:00:00Z");
  now(): Date { return new Date(this.t); }
  tick(ms: number): void { this.t += ms; }
}
const boom = async (): Promise<never> => { throw new Error("planner down"); };
const fine = async () => "plan";

test("stays CLOSED below the threshold and resets the count after a success", async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3, cooldownMs: 1000 }, new ManualClock());
  await assert.rejects(cb.execute(boom));
  await assert.rejects(cb.execute(boom));
  assert.equal(await cb.execute(fine), "plan");
  assert.equal(cb.stats().consecutiveFailures, 0);
  await assert.rejects(cb.execute(boom));
  assert.equal(cb.current, "CLOSED");
});

test("trips OPEN at the threshold and then refuses calls without running them", async () => {
  const cb = new CircuitBreaker({ failureThreshold: 2, cooldownMs: 1000 }, new ManualClock());
  await assert.rejects(cb.execute(boom));
  await assert.rejects(cb.execute(boom));
  assert.equal(cb.current, "OPEN");
  let ran = false;
  await assert.rejects(cb.execute(async () => { ran = true; return 1; }), (e: unknown) => e instanceof CircuitOpenError && e.retryInMs === 1000);
  assert.equal(ran, false);
  assert.deepEqual(cb.stats(), { state: "OPEN", consecutiveFailures: 2, trips: 1, rejected: 1 });
});

test("after the cool-down one successful trial closes the breaker", async () => {
  const clock = new ManualClock();
  const cb = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 500 }, clock);
  await assert.rejects(cb.execute(boom));
  clock.tick(499);
  assert.equal(cb.current, "OPEN");
  clock.tick(1);
  assert.equal(cb.current, "HALF_OPEN");
  assert.equal(await cb.execute(fine), "plan");
  assert.equal(cb.current, "CLOSED");
});

test("a failed trial re-opens the breaker and restarts the cool-down", async () => {
  const clock = new ManualClock();
  const cb = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 500 }, clock);
  await assert.rejects(cb.execute(boom));
  clock.tick(500);
  await assert.rejects(cb.execute(boom), /planner down/);
  assert.equal(cb.current, "OPEN");
  clock.tick(499);
  await assert.rejects(cb.execute(fine), CircuitOpenError);
  assert.equal(cb.stats().trips, 2);
});

test("only one trial call at a time is allowed in HALF_OPEN", async () => {
  const clock = new ManualClock();
  const cb = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 100 }, clock);
  await assert.rejects(cb.execute(boom));
  clock.tick(100);
  let release!: () => void;
  const slow = cb.execute(() => new Promise<string>((r) => { release = () => r("late plan"); }));
  await assert.rejects(cb.execute(fine), CircuitOpenError);
  release();
  assert.equal(await slow, "late plan");
  assert.equal(cb.current, "CLOSED");
});

test("errors the caller marks as not-a-failure do not trip the breaker", async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 100, isFailure: (e) => !(e instanceof RangeError) }, new ManualClock());
  await assert.rejects(cb.execute(async () => { throw new RangeError("bad input from us"); }));
  assert.equal(cb.current, "CLOSED");
});

test("state changes are reported to listeners (used for logs and metrics)", async () => {
  const clock = new ManualClock();
  const cb = new CircuitBreaker({ failureThreshold: 1, cooldownMs: 10 }, clock);
  const seen: string[] = [];
  cb.onStateChange((from: BreakerState, to: BreakerState) => seen.push(`${from}->${to}`));
  await assert.rejects(cb.execute(boom));
  clock.tick(10);
  await cb.execute(fine);
  assert.deepEqual(seen, ["CLOSED->OPEN", "OPEN->HALF_OPEN", "HALF_OPEN->CLOSED"]);
});

test("rejects nonsensical options", () => {
  assert.throws(() => new CircuitBreaker({ failureThreshold: 0, cooldownMs: 10 }));
  assert.throws(() => new CircuitBreaker({ failureThreshold: 1, cooldownMs: -1 }));
});
