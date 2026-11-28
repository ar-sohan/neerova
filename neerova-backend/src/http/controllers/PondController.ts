import { Request, Response, NextFunction } from "express";
import { PondRepository } from "../../ponds/PondRepository";
import { FeedScheduler } from "../../feeding/FeedingRoles";
import { Pond } from "../../ponds/Pond";
import { NotFoundError } from "../../shared/errors";
// Depends on FeedScheduler only (ISP) — the controller cannot dispense feed.
export class PondController {
  constructor(private readonly ponds: PondRepository, private readonly feeding: FeedScheduler) {}
  listByFarm = (req: Request, res: Response): void => {
    const ponds = this.ponds.findByFarm(req.params.farmId).map(pondResponse);
    res.json({ count: ponds.length, ponds });
  };
  get = (req: Request, res: Response, next: NextFunction): void => {
    try { res.json(pondResponse(this.find(req.params.pondId))); } catch (err) { next(err); }
  };
  ration = (req: Request, res: Response, next: NextFunction): void => {
    try { this.find(req.params.pondId); res.json(this.feeding.planDailyRation(req.params.pondId)); } catch (err) { next(err); }
  };
  private find(id: string): Pond {
    const pond = this.ponds.findById(id);
    if (!pond) throw new NotFoundError(`Unknown pond ${id}`);
    return pond;
  }
}
export function pondResponse(p: Pond) {
  return { id: p.id, farmId: p.farmId, name: p.name, areaM2: p.areaM2, depthM: p.depthM, species: p.species,
    biomassKg: p.biomassKg, aerators: p.aerators.map((a) => ({ id: a.id, kind: a.kind, description: a.describe() })) };
}
