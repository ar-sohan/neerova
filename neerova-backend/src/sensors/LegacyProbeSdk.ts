// A pretend vendor SDK for an older multi-parameter probe that some farms already own. We do NOT
// control this interface: it reports oxygen as % SATURATION and temperature in FAHRENHEIT, packed
// into one string. (Mixing units silently is how the Mars Climate Orbiter was lost.)
export class LegacyProbeSdk {
  private readonly devices = new Map<string, { o2pct: number; tempF: number; ph: number }>();
  /** Simulator hook: set what a device will report next. */
  setDevice(deviceCode: string, o2pct: number, tempF: number, ph: number): void { this.devices.set(deviceCode, { o2pct, tempF, ph }); }
  poll(deviceCode: string): string {
    const d = this.devices.get(deviceCode);
    if (!d) throw new Error(`LegacyProbeSdk: device '${deviceCode}' not responding`);
    return `O2%=${d.o2pct.toFixed(1)};T(F)=${d.tempF.toFixed(1)};PH=${d.ph.toFixed(2)}`;
  }
}
