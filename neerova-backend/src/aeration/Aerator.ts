// LSP. Every Aerator can be used anywhere an Aerator is expected: none of them throws
// "not supported". Equipment that can report electrical current ALSO implements PowerMetered.
// A solar aerator has no current clamp, so it simply does not implement PowerMetered —
// instead of implementing it and throwing (the "rickshaw without GPS" mistake from the lecture).
export type AeratorKind = "paddlewheel" | "diffused-air" | "solar";
export interface Aerator {
  readonly id: string;
  readonly kind: AeratorKind;
  oxygenTransferKgPerHour(): number; // standard oxygen transfer rate (SOTR)
  gridPowerKw(): number;             // 0 for off-grid equipment
  describe(): string;
}
export interface PowerMetered { readCurrentAmps(): number; }

export class PaddlewheelAerator implements Aerator, PowerMetered {
  readonly kind = "paddlewheel" as const;
  constructor(public readonly id: string, private readonly kw = 1.5) {}
  oxygenTransferKgPerHour(): number { return 2.0; }
  gridPowerKw(): number { return this.kw; }
  readCurrentAmps(): number { return Math.round((this.kw * 1000) / 230 * 10) / 10; }
  describe(): string { return `Paddlewheel ${this.kw} kW`; }
}
export class DiffusedAirAerator implements Aerator, PowerMetered {
  readonly kind = "diffused-air" as const;
  constructor(public readonly id: string, private readonly kw = 0.75) {}
  oxygenTransferKgPerHour(): number { return 1.0; }
  gridPowerKw(): number { return this.kw; }
  readCurrentAmps(): number { return Math.round((this.kw * 1000) / 230 * 10) / 10; }
  describe(): string { return `Diffused-air ${this.kw} kW`; }
}
export class SolarAerator implements Aerator {
  readonly kind = "solar" as const;
  constructor(public readonly id: string) {}
  oxygenTransferKgPerHour(): number { return 0.6; }
  gridPowerKw(): number { return 0; }
  describe(): string { return "Solar (battery) aerator"; }
}
export function isPowerMetered(a: Aerator): a is Aerator & PowerMetered {
  return typeof (a as Partial<PowerMetered>).readCurrentAmps === "function";
}
