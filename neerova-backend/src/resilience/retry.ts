// RETRY WITH EXPONENTIAL BACKOFF (Week 6, rewritten in Week 14 in Neerova's own style).
//
// A rural 3G link drops one request in twenty. Trying again usually works — but trying again
// IMMEDIATELY, from every pond at once, can knock a struggling service over ("retry storm").
// So each wait doubles (base, 2×base, 4×base …), is capped at maxDelayMs, and can get random jitter
// so a thousand edge boxes do not retry in lock-step.
//
// Only retry operations that are safe to repeat: reads, and writes that carry an idempotency key
// (see PaymentService: "sub-<farm>-<month>"). Never blindly retry "switch aerator 3 on".
export interface RetryOptions {
  attempts: number;                         // total tries, including the first one (>= 1)
  baseDelayMs?: number;                     // first wait; default 10 ms
  maxDelayMs?: number;                      // ceiling for one wait; default 2 000 ms
  jitter?: boolean;                         // spread waits randomly in [delay/2, delay]; default false
  shouldRetry?: (err: unknown, attempt: number) => boolean; // e.g. do not retry a 400 Bad Request
  sleep?: (ms: number) => Promise<void>;    // injectable so tests never really wait
  random?: () => number;                    // injectable for deterministic jitter in tests
}

/** The wait before attempt `attempt + 1` (attempt is 1-based). Exported so it can be tested and plotted. */
export function backoffDelay(attempt: number, opts: Pick<RetryOptions, "baseDelayMs" | "maxDelayMs" | "jitter" | "random">): number {
  const base = opts.baseDelayMs ?? 10;
  const capped = Math.min(opts.maxDelayMs ?? 2000, base * 2 ** (attempt - 1));
  if (!opts.jitter) return capped;
  const r = (opts.random ?? Math.random)();
  return Math.round(capped / 2 + r * (capped / 2));
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `action` up to `attempts` times. Resolves with the first success. When every attempt fails it
 * rethrows the LAST error unchanged (callers such as the circuit breaker look at the real cause).
 */
export async function retry<T>(action: (attempt: number) => Promise<T>, opts: RetryOptions): Promise<T> {
  if (!Number.isInteger(opts.attempts) || opts.attempts < 1) throw new Error("attempts must be a whole number >= 1");
  const sleep = opts.sleep ?? realSleep;
  for (let attempt = 1; ; attempt++) {
    try {
      return await action(attempt);
    } catch (err) {
      const outOfTries = attempt >= opts.attempts;
      const giveUp = outOfTries || (opts.shouldRetry !== undefined && !opts.shouldRetry(err, attempt));
      if (giveUp) throw err;
      await sleep(backoffDelay(attempt, opts));
    }
  }
}
