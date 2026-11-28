import { Clock } from "../shared/types";
import { NotFoundError } from "../shared/errors";
import { WaterReading } from "../monitoring/WaterReading";
import { SensorPort } from "./SensorPort";
import { LegacyProbeSdk } from "./LegacyProbeSdk";
// ADAPTER (Week 4). Makes LegacyProbeSdk satisfy SensorPort: poll(device) -> readNow(pond),
// a packed string -> a WaterReading, °F -> °C and % saturation -> mg/L. Callers never see the SDK.
export class LegacyProbeAdapter implements SensorPort {
  constructor(private readonly sdk: LegacyProbeSdk, private readonly deviceForPond: Record<string, string>, private readonly clock: Clock) {}
  readNow(pondId: string): WaterReading {
    const device = this.deviceForPond[pondId];
    if (!device) throw new NotFoundError(`No probe installed in pond ${pondId}`);
    const f = parse(this.sdk.poll(device));
    const tempC = round(((f["T(F)"] - 32) * 5) / 9);
    const doMgL = round((f["O2%"] / 100) * saturationMgL(tempC));
    return new WaterReading(pondId, device, doMgL, tempC, f["PH"], this.clock.now());
  }
}
/** Oxygen solubility in fresh water at sea level (mg/L), cubic fit valid 0–40 °C. */
export function saturationMgL(tempC: number): number {
  return 14.62 - 0.3898 * tempC + 0.006969 * tempC ** 2 - 0.00005897 * tempC ** 3;
}
function parse(raw: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw.split(";")) { const [k, v] = part.split("="); out[k] = Number(v); }
  return out;
}
function round(n: number): number { return Math.round(n * 100) / 100; }
