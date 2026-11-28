import { PondRepository } from "../ponds/PondRepository";
import { Pond } from "../ponds/Pond";
import { LegacyProbeSdk } from "../sensors/LegacyProbeSdk";
import { AccountRepository } from "../accounts/AccountRepository";
export function seedAccounts(accounts: AccountRepository): void {
  accounts.save({ userId: "user_01", phone: "+8801700000001", name: "Rahim (farmer)", role: "farmer", farmId: "farm_01" });
  accounts.save({ userId: "user_02", phone: "+8801700000002", name: "Karim (farmer)", role: "farmer", farmId: "farm_02" });
  accounts.save({ userId: "user_09", phone: "+8801900000009", name: "Extension officer", role: "officer" });
}
import { DiffusedAirAerator, PaddlewheelAerator, SolarAerator } from "../aeration/Aerator";
// Demo farm in Mymensingh: two ponds with different equipment.
// Which legacy probe sits in which pond (used by the Week 4 Adapter).
export const probeForPond: Record<string, string> = { pond_01: "AQS-0001", pond_02: "AQS-0002" };
export function seedProbes(sdk: LegacyProbeSdk): void {
  sdk.setDevice("AQS-0001", 92, 86, 7.6); // 92 % saturation at 30 °C ≈ 7.0 mg/L
  sdk.setDevice("AQS-0002", 70, 84.2, 7.3);
}
export function seedDemoFarm(ponds: PondRepository): void {
  ponds.save(new Pond("pond_01", "farm_01", "Mymensingh Pond 1", 3000, 1.5, "tilapia", 2500,
    [new PaddlewheelAerator("aer_01"), new PaddlewheelAerator("aer_02"), new PaddlewheelAerator("aer_03"), new SolarAerator("aer_04")], "+8801700000001"));
  ponds.save(new Pond("pond_02", "farm_01", "Mymensingh Pond 2", 2000, 1.2, "pangasius", 1800,
    [new PaddlewheelAerator("aer_05"), new DiffusedAirAerator("aer_06")], "+8801700000001"));
}
