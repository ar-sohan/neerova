import { NotFoundError } from "../shared/errors";
import { PondRepository } from "../ponds/PondRepository";
import { ReadingReader } from "../monitoring/ReadingRepository";
import { SpeciesProfileFactory, speciesProfileFactory } from "../species/SpeciesProfileFactory";
import { FeedRation, FeedScheduler } from "./FeedingRoles";
// Daily ration = biomass x feed rate. Feeding raises oxygen demand, so when DO is low the ration is
// cut (or skipped) — the feeding module and the water-quality module cooperate through interfaces.
// Week 3: rates and limits come from the pond's species profile family (Abstract Factory).
export class FeedingPlanner implements FeedScheduler {
  constructor(private readonly ponds: PondRepository, private readonly readings: ReadingReader,
    private readonly profiles: (species: string) => SpeciesProfileFactory = speciesProfileFactory) {}
  planDailyRation(pondId: string): FeedRation {
    const pond = this.ponds.findById(pondId);
    if (!pond) throw new NotFoundError(`Unknown pond ${pondId}`);
    const profile = this.profiles(pond.species);
    const policy = profile.createFeedingPolicy();
    const oxygen = profile.createOxygenThresholds();
    const full = Math.round(pond.biomassKg * (policy.feedRatePct / 100) * 10) / 10;
    const r = this.readings.latest(pondId);
    if (r && r.dissolvedOxygenMgL < oxygen.criticalDoMgL) return { pondId, totalKg: 0, sessions: 0, reason: "feeding skipped: DO critical" };
    if (r && r.dissolvedOxygenMgL < policy.lowDoMgL) return { pondId, totalKg: Math.round(full * 5) / 10, sessions: Math.max(1, policy.sessionsPerDay - 1), reason: "ration halved: DO low" };
    return { pondId, totalKg: full, sessions: policy.sessionsPerDay, reason: `normal ration (${profile.species})` };
  }
}
