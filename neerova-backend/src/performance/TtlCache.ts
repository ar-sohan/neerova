import { Clock } from "../shared/types";
// PERFORMANCE (Week 9). In-memory cache with a TTL per entry. ALWAYS set a TTL: stale weather is
// acceptable for 30 minutes, stale forever is not. The Clock is injected so tests can expire entries.
export class TtlCache<V> {
  private readonly store = new Map<string, { value: V; expiresAt: number }>();
  constructor(private readonly ttlMs: number, private readonly clock: Clock = { now: () => new Date() }) {}
  get(key: string): V | undefined {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (this.clock.now().getTime() >= e.expiresAt) { this.store.delete(key); return undefined; }
    return e.value;
  }
  set(key: string, value: V): void { this.store.set(key, { value, expiresAt: this.clock.now().getTime() + this.ttlMs }); }
  size(): number { return this.store.size; }
}
// CACHE-ASIDE: look in the cache; on a miss load from the source, store with TTL, return.
export async function cacheAside<V>(cache: TtlCache<V>, key: string, load: () => Promise<V>, onMiss?: () => void): Promise<V> {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  onMiss?.();
  const value = await load();
  cache.set(key, value);
  return value;
}
