import { Request, Response, NextFunction } from "express";
import { PlanNightAerationUseCase } from "../../app/PlanNightAerationUseCase";
import { PlanReader } from "../../planning/PlanRepository";
import { NotFoundError } from "../../shared/errors";
import { parsePlanRequest, planResponse } from "../dto/PlanDtos";
export class PlanController {
  constructor(private readonly planNight: PlanNightAerationUseCase, private readonly plans: PlanReader) {}
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = parsePlanRequest(req.body ?? {});
      const out = await this.planNight.execute({ pondId: req.params.pondId, ...input });
      res.status(201).json(planResponse(out.plan, out.report));
    } catch (err) { next(err); }
  };
  get = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const plan = this.plans.findById(req.params.planId);
      if (!plan) throw new NotFoundError(`Unknown plan ${req.params.planId}`);
      res.json(planResponse(plan));
    } catch (err) { next(err); }
  };
}
