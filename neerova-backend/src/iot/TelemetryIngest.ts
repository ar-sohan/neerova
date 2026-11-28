import { WaterReading } from "../monitoring/WaterReading";
import { RecordReadingUseCase } from "../app/RecordReadingUseCase";
import { Logger } from "../shared/types";
import { ForwardedReading } from "./EdgeProcessor";
// Cloud-side ingestion: an edge-forwarded MQTT message becomes a domain WaterReading (an Adapter from
// the wire format). A dead probe (doMgL = null) is logged, not stored as a fake value.
export class TelemetryIngest {
  ingested = 0;
  constructor(private readonly record: RecordReadingUseCase, private readonly logger?: Logger) {}
  async handle(r: ForwardedReading): Promise<void> {
    if (r.msg.doMgL === null) { this.logger?.warn("telemetry.probe_dead", { pondId: r.pondId }); return; }
    try {
      await this.record.execute(new WaterReading(r.pondId, r.msg.sensorId, r.msg.doMgL, r.msg.tempC, r.msg.ph, new Date(r.msg.ts)));
      this.ingested++;
    } catch (err) { this.logger?.error("telemetry.rejected", { pondId: r.pondId, error: err instanceof Error ? err.message : String(err) }); }
  }
}
