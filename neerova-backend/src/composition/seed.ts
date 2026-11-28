import { PondRepository } from "../ponds/PondRepository";
import { Pond } from "../ponds/Pond";
import { DiffusedAirAerator, PaddlewheelAerator, SolarAerator } from "../aeration/Aerator";
// Demo farm in Mymensingh: two ponds with different equipment.
export function seedDemoFarm(ponds: PondRepository): void {
  ponds.save(new Pond("pond_01", "farm_01", "Mymensingh Pond 1", 3000, 1.5, "tilapia", 2500,
    [new PaddlewheelAerator("aer_01"), new PaddlewheelAerator("aer_02"), new PaddlewheelAerator("aer_03"), new SolarAerator("aer_04")], "+8801700000001"));
  ponds.save(new Pond("pond_02", "farm_01", "Mymensingh Pond 2", 2000, 1.2, "pangasius", 1800,
    [new PaddlewheelAerator("aer_05"), new DiffusedAirAerator("aer_06")], "+8801700000001"));
}
