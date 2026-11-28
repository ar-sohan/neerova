import { NotFoundError } from "../shared/errors";
import { WaterQualityService } from "../monitoring/WaterQualityService";
import { WaterReading, WaterStatus } from "../monitoring/WaterReading";
import { PondRepository } from "../ponds/PondRepository";
import { AlertDispatcher } from "../alerts/AlertDispatcher";
// Monitoring scenario: store a reading; a CRITICAL reading immediately alerts the farmer.
export class RecordReadingUseCase {
  constructor(private readonly ponds: PondRepository, private readonly waterQuality: WaterQualityService, private readonly alerts: AlertDispatcher) {}
  async execute(reading: WaterReading): Promise<WaterStatus> {
    const pond = this.ponds.findById(reading.pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${reading.pondId}`);
    const status = this.waterQuality.record(reading);
    if (status === "CRITICAL")
      await this.alerts.alert("CRITICAL", pond.ownerContact,
        `${pond.name}: dissolved oxygen ${reading.dissolvedOxygenMgL} mg/L is critical. Start aerators now.`);
    return status;
  }
}
