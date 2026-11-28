import { WaterReading, WaterStatus } from "../../monitoring/WaterReading";
import { ValidationError } from "../../shared/errors";
// DTOs: the HTTP shape is translated to/from domain objects here, so the domain never sees `req.body`.
export interface ReadingBody { sensorId?: unknown; dissolvedOxygenMgL?: unknown; temperatureC?: unknown; ph?: unknown; takenAt?: unknown; }
export function parseReading(pondId: string, body: ReadingBody, now: Date): WaterReading {
  const sensorId = typeof body.sensorId === "string" && body.sensorId.trim() ? body.sensorId : "unknown";
  const takenAt = body.takenAt === undefined ? now : new Date(String(body.takenAt));
  if (Number.isNaN(takenAt.getTime())) throw new ValidationError("takenAt must be an ISO date");
  return new WaterReading(pondId, sensorId, requireNumber(body.dissolvedOxygenMgL, "dissolvedOxygenMgL"),
    requireNumber(body.temperatureC, "temperatureC"), requireNumber(body.ph, "ph"), takenAt);
}
export function requireNumber(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ValidationError(`${field} must be a number`);
  return v;
}
export function readingResponse(r: WaterReading, status?: WaterStatus) {
  return { pondId: r.pondId, sensorId: r.sensorId, dissolvedOxygenMgL: r.dissolvedOxygenMgL, temperatureC: r.temperatureC,
    ph: r.ph, takenAt: r.takenAt.toISOString(), ...(status ? { status } : {}) };
}
