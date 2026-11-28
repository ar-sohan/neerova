import { Pond } from "../../src/ponds/Pond";
import { PaddlewheelAerator, SolarAerator } from "../../src/aeration/Aerator";
import { WaterReading } from "../../src/monitoring/WaterReading";
import { Logger } from "../../src/shared/types";
export const silentLogger: Logger = { info() {}, warn() {}, error() {} };
export const fixedClock = (iso = "2026-12-01T18:00:00Z") => ({ now: () => new Date(iso) });
export function demoPond(aerators = 3): Pond {
  const list = Array.from({ length: aerators }, (_, i) => new PaddlewheelAerator(`aer_${i + 1}`));
  return new Pond("pond_01", "farm_01", "Test Pond", 3000, 1.5, "tilapia", 2500, [...list, new SolarAerator("aer_solar")], "+8801700000001");
}
export function reading(doMgL: number, at = "2026-12-01T17:55:00Z", pondId = "pond_01"): WaterReading {
  return new WaterReading(pondId, "node_01", doMgL, 30, 7.5, new Date(at));
}
