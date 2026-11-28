// SRP: a WaterReading only HOLDS one sensor sample. Validation, storage and classification live
// in separate classes (ReadingValidator, ReadingRepository, WaterQualityService).
export class WaterReading {
  constructor(
    public readonly pondId: string,
    public readonly sensorId: string,
    public readonly dissolvedOxygenMgL: number,
    public readonly temperatureC: number,
    public readonly ph: number,
    public readonly takenAt: Date,
  ) {}
}
export type WaterStatus = "OK" | "WARNING" | "CRITICAL";
