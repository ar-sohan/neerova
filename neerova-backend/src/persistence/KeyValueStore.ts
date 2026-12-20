import { Clock } from "../shared/types";
// KEY-VALUE PORT (Week 15). What Neerova needs from Redis, and nothing more: strings with an expiry.
// AP data lives here (ADR-000): latest readings and cached weather. If Redis is briefly unavailable,
// callers fall back to their own memory; nothing safety-critical depends on this store.
export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlMs?: number): Promise<void>;
  /** Keys that start with `prefix` (use sparingly: start-up only). */
  keys(prefix: string): Promise<string[]>;
}

export class InMemoryKeyValueStore implements KeyValueStore {
  private readonly data = new Map<string, { value: string; expiresAt: number }>();
  constructor(private readonly clock: Clock = { now: () => new Date() }) {}
  async get(key: string): Promise<string | undefined> {
    const e = this.data.get(key);
    if (!e) return undefined;
    if (this.clock.now().getTime() >= e.expiresAt) { this.data.delete(key); return undefined; }
    return e.value;
  }
  async set(key: string, value: string, ttlMs?: number): Promise<void> {
    this.data.set(key, { value, expiresAt: ttlMs === undefined ? Number.POSITIVE_INFINITY : this.clock.now().getTime() + ttlMs });
  }
  async keys(prefix: string): Promise<string[]> {
    const now = this.clock.now().getTime();
    return [...this.data.entries()].filter(([k, e]) => k.startsWith(prefix) && e.expiresAt > now).map(([k]) => k);
  }
}
