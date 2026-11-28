import { createHash } from "crypto";
// CONSISTENT HASHING (Week 8). Nodes and keys sit on a hash ring; a key belongs to the first node
// clockwise. With `hash % N`, adding a shard remaps almost every pond; on a ring with virtual nodes
// only ~1/N of ponds move. Used to shard readings by pondId (and, in production, the Redis cluster).
export class ConsistentHashRing {
  private readonly ring = new Map<number, string>();
  private sorted: number[] = [];
  private readonly nodes = new Set<string>();
  constructor(private readonly virtualNodes = 100) {}
  private hash(key: string): number { return createHash("md5").update(key).digest().readUInt32BE(0); }
  addNode(node: string): void {
    if (this.nodes.has(node)) return;
    this.nodes.add(node);
    for (let i = 0; i < this.virtualNodes; i++) this.ring.set(this.hash(`${node}#${i}`), node);
    this.sorted = [...this.ring.keys()].sort((a, b) => a - b);
  }
  removeNode(node: string): void {
    if (!this.nodes.delete(node)) return;
    for (let i = 0; i < this.virtualNodes; i++) this.ring.delete(this.hash(`${node}#${i}`));
    this.sorted = [...this.ring.keys()].sort((a, b) => a - b);
  }
  nodeFor(key: string): string | null {
    if (!this.sorted.length) return null;
    const h = this.hash(key);
    let lo = 0, hi = this.sorted.length - 1;
    if (h > this.sorted[hi]) return this.ring.get(this.sorted[0])!;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.sorted[mid] >= h) hi = mid; else lo = mid + 1; }
    return this.ring.get(this.sorted[lo])!;
  }
  get nodeCount(): number { return this.nodes.size; }
}
