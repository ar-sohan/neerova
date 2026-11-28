// The shared MQTT contract between pond nodes, edge box, simulator and cloud.
//   telemetry  QoS 0  latest value wins; a lost sample is replaced a minute later
//   alert      QoS 1  at least once; consumers must be idempotent
//   cmd        QoS 2  exactly once semantics; we also carry a commandId so nodes de-duplicate
//   state      QoS 1  what the node actually did (acknowledgement)
export const topic = {
  telemetry: (farmId: string, pondId: string) => `farm/${farmId}/pond/${pondId}/telemetry`,
  cmd: (farmId: string, pondId: string) => `farm/${farmId}/pond/${pondId}/cmd`,
  state: (farmId: string, pondId: string) => `farm/${farmId}/pond/${pondId}/state`,
  alert: (farmId: string, pondId: string) => `farm/${farmId}/pond/${pondId}/alert`,
};
export function parsePondTopic(t: string): { farmId: string; pondId: string; kind: string } | null {
  const m = t.match(/^farm\/([^/]+)\/pond\/([^/]+)\/([^/]+)$/);
  return m ? { farmId: m[1], pondId: m[2], kind: m[3] } : null;
}
export interface TelemetryMsg { sensorId: string; doMgL: number | null; tempC: number; ph: number; ts: number; }
export interface CommandMsg { commandId: string; aeratorsOn: number; reason: string; }
export interface StateMsg { aeratorsOn: number; source: "command" | "reflex" | "timer"; commandId?: string; }
