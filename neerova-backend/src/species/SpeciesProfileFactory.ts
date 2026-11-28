// ABSTRACT FACTORY (Week 3, owner: Anurag Sarkar). A species profile is a FAMILY of related settings
// that must stay consistent: the oxygen thresholds and the feeding policy for the same species.
// Choosing one factory swaps the whole family, so a pond can never get shrimp oxygen limits with a
// pangasius feeding rate by mistake.
export interface OxygenThresholds { minSafeDoMgL: number; warningDoMgL: number; criticalDoMgL: number; }
export interface FeedingPolicy { feedRatePct: number; sessionsPerDay: number; lowDoMgL: number; }

export interface SpeciesProfileFactory {
  readonly species: string;
  createOxygenThresholds(): OxygenThresholds;
  createFeedingPolicy(): FeedingPolicy;
}
export class TilapiaProfileFactory implements SpeciesProfileFactory {
  readonly species = "tilapia";
  createOxygenThresholds(): OxygenThresholds { return { minSafeDoMgL: 3.0, warningDoMgL: 4.0, criticalDoMgL: 2.0 }; }
  createFeedingPolicy(): FeedingPolicy { return { feedRatePct: 3, sessionsPerDay: 3, lowDoMgL: 4.0 }; }
}
// Pangasius can gulp air, so it tolerates lower DO — but eats more.
export class PangasiusProfileFactory implements SpeciesProfileFactory {
  readonly species = "pangasius";
  createOxygenThresholds(): OxygenThresholds { return { minSafeDoMgL: 2.5, warningDoMgL: 3.5, criticalDoMgL: 1.5 }; }
  createFeedingPolicy(): FeedingPolicy { return { feedRatePct: 4, sessionsPerDay: 2, lowDoMgL: 3.0 }; }
}
// Shrimp are the most oxygen-sensitive and are fed little and often.
export class ShrimpProfileFactory implements SpeciesProfileFactory {
  readonly species = "shrimp";
  createOxygenThresholds(): OxygenThresholds { return { minSafeDoMgL: 4.0, warningDoMgL: 4.5, criticalDoMgL: 3.0 }; }
  createFeedingPolicy(): FeedingPolicy { return { feedRatePct: 2.5, sessionsPerDay: 4, lowDoMgL: 4.5 }; }
}
export function speciesProfileFactory(species: string): SpeciesProfileFactory {
  switch (species.toLowerCase()) {
    case "pangasius": return new PangasiusProfileFactory();
    case "shrimp": return new ShrimpProfileFactory();
    default: return new TilapiaProfileFactory();
  }
}
