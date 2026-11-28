import { WaterReading } from "../monitoring/WaterReading";
// The interface Neerova expects from any probe: a reading in SI units (mg/L, °C).
export interface SensorPort { readNow(pondId: string): WaterReading; }
