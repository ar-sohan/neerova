import { Pond } from "./Pond";
import { PondRepository } from "./PondRepository";
export class InMemoryPondRepository implements PondRepository {
  private readonly ponds = new Map<string, Pond>();
  findById(id: string): Pond | undefined { return this.ponds.get(id); }
  findByFarm(farmId: string): Pond[] { return [...this.ponds.values()].filter((p) => p.farmId === farmId); }
  save(pond: Pond): void { this.ponds.set(pond.id, pond); }
}
