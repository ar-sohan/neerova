import { Request, Response, NextFunction } from "express";
import { NightAerationFacade } from "../../app/NightAerationFacade";
import { ActivatePlanUseCase } from "../../app/ActivatePlanUseCase";
import { PlanReader } from "../../planning/PlanRepository";
import { NotFoundError } from "../../shared/errors";
import { parsePlanRequest, planResponse } from "../dto/PlanDtos";
// Week 4: the controller talks to ONE object — the Facade.
export class PlanController {
  constructor(private readonly facade: NightAerationFacade, private readonly plans: PlanReader, private readonly activation?: ActivatePlanUseCase) {}
  confirm = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!this.activation) throw new NotFoundError("activation not configured");
      const who = (res.locals.principal as { sub?: string } | undefined)?.sub ?? (typeof req.body?.by === "string" ? req.body.by : "farmer");
      res.json(this.activation.confirm(req.params.planId, who));
    } catch (err) { next(err); }
  };
  activate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try { if (!this.activation) throw new NotFoundError("activation not configured"); res.json(await this.activation.execute(req.params.planId)); } catch (err) { next(err); }
  };
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = parsePlanRequest(req.body ?? {});
      const out = await this.facade.planTonight({ pondId: req.params.pondId, ...input });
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
  costBreakdown = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const tree = this.facade.costBreakdown(req.params.planId);
      res.json({ planId: req.params.planId, total: { amount: tree.amount().amount, currency: tree.amount().currency }, breakdown: tree.print().split("\n") });
    } catch (err) { next(err); }
  };
}
