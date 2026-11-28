import { ReadingRepository } from "../monitoring/ReadingRepository";
import { WaterReading } from "../monitoring/WaterReading";
import { ConsistentHashRing } from "./ConsistentHashRing";
// SHARDING (Week 8). Readings are the highest-volume data (every pond node, every minute). They are
// partitioned by pondId so all readings of one pond live on one shard (latest/history stay local).
// Same ReadingRepository interface: the services above cannot tell they are talking to N stores.
export class ShardedReadingRepository implements ReadingRepository {
  private readonly ring = new ConsistentHashRing();
  constructor(private readonly shards: Map<string, ReadingRepository>) {
    for (const name of shards.keys()) this.ring.addNode(name);
  }
  shardFor(pondId: string): string { return this.ring.nodeFor(pondId)!; }
  private repo(pondId: string): ReadingRepository { return this.shards.get(this.shardFor(pondId))!; }
  append(r: WaterReading): void { this.repo(r.pondId).append(r); }
  latest(pondId: string): WaterReading | undefined { return this.repo(pondId).latest(pondId); }
  history(pondId: string, limit: number): WaterReading[] { return this.repo(pondId).history(pondId, limit); }
}
