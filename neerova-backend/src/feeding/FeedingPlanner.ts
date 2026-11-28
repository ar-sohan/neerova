import { NotFoundError } from "../shared/errors";
import { PondRepository } from "../ponds/PondRepository";
import { ReadingReader } from "../monitoring/ReadingRepository";
import { FeedRation, FeedScheduler } from "./FeedingRoles";
// Daily ration = biomass × feed rate. Feeding raises oxygen demand, so when DO is low the ration is
// cut (or skipped) — the feeding module and the water-quality module cooperate through interfaces.
export class FeedingPlanner implements FeedScheduler {
  constructor(private readonly ponds: PondRepository, private readonly readings: ReadingReader, private readonly feedRatePct = 3, private readonly lowDoMgL = 4, private readonly criticalDoMgL = 2) {}
  planDailyRation(pondId: string): FeedRation {
    const pond = this.ponds.findById(pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${pondId}`);
    const full = Math.round(pond.biomassKg * (this.feedRatePct / 100) * 10) / 10;
    const r = this.readings.latest(pondId);
    if (r && r.dissolvedOxygenMgL < this.criticalDoMgL) return { pondId, totalKg: 0, sessions: 0, reason: "feeding skipped: DO critical" };
    if (r && r.dissolvedOxygenMgL < this.lowDoMgL) return { pondId, totalKg: Math.round(full * 5) / 10, sessions: 2, reason: "ration halved: DO low" };
    return { pondId, totalKg: full, sessions: 3, reason: "normal ration" };
  }
}
