import { Request, Response, NextFunction } from "express";
import { CanaryRouter } from "../../deploy/CanaryRouter";
import { requireNumber } from "../dto/ReadingDtos";
export class DeployController {
  constructor(private readonly canary: CanaryRouter) {}
  status = (_req: Request, res: Response): void => { res.json({ percent: this.canary.canaryPercent, rolledBack: this.canary.rolledBack, ...this.canary.rates() }); };
  promote = (req: Request, res: Response, next: NextFunction): void => {
    try { this.canary.promote(requireNumber(req.body?.percent, "percent")); this.status(req, res); } catch (err) { next(err); }
  };
}
