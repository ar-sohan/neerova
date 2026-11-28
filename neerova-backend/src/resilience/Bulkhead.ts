// BULKHEAD (Week 8). Caps concurrent calls to one dependency, like watertight compartments in a hull.
// At dusk hundreds of ponds ask the cloud planner at once; without a cap, slow LLM calls would hold
// every worker and even health checks would time out. Excess calls fail fast and use the fallback.
export class BulkheadFullError extends Error {
  constructor(name: string) { super(`Bulkhead '${name}' is full`); this.name = "BulkheadFullError"; }
}
export class Bulkhead {
  private active = 0;
  constructor(private readonly maxConcurrent: number, readonly label = "default") {}
  get inFlight(): number { return this.active; }
  async execute<T>(action: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) throw new BulkheadFullError(this.label);
    this.active++;
    try { return await action(); } finally { this.active--; }
  }
}
