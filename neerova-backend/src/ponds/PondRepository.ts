import { Pond } from "./Pond";
export interface PondRepository {
  findById(id: string): Pond | undefined;
  findByFarm(farmId: string): Pond[];
  save(pond: Pond): void;
}
