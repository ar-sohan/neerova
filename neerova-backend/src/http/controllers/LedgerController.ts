import { Request, Response } from "express";
import { DecisionLedger } from "../../ledger/DecisionLedger";
export class LedgerController {
  constructor(private readonly ledger: DecisionLedger) {}
  verify = (_req: Request, res: Response): void => { res.json(this.ledger.verify()); };
  decisions = (req: Request, res: Response): void => {
    const entries = this.ledger.entries(req.params.pondId); res.json({ count: entries.length, entries });
  };
}
