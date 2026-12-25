import { Request, Response, NextFunction } from "express";
import { ManualOverrideUseCase } from "../../app/ManualOverrideUseCase";
import { requireNumber } from "../dto/ReadingDtos";
export class ActuationController {
  constructor(private readonly override: ManualOverrideUseCase) {}
  status = (req: Request, res: Response): void => { res.json(this.override.status(req.params.pondId)); };
  switch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try { res.json(await this.override.switch(req.params.pondId, requireNumber(req.body?.running, "running"))); } catch (err) { next(err); }
  };
  /** Officers: undo the last override on any pond. */
  undo = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try { res.json(await this.override.undoLast()); } catch (err) { next(err); }
  };
  /** Farmers: undo the last override on THEIR pond (the pond guard checks ownership). */
  undoPond = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try { res.json(await this.override.undoLast(req.params.pondId)); } catch (err) { next(err); }
  };
  audit = (_req: Request, res: Response): void => { res.json({ entries: this.override.audit() }); };
  auditPond = (req: Request, res: Response): void => { res.json({ entries: this.override.audit(req.params.pondId) }); };
}
