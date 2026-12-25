import { NotFoundError } from "../shared/errors";
import { PondRepository } from "../ponds/PondRepository";
import { AeratorController } from "../actuation/AeratorController";
import { CommandInvoker } from "../actuation/Command";
import { SwitchAeratorsCommand } from "../actuation/SwitchAeratorsCommand";
import { DecisionLedger } from "../ledger/DecisionLedger";
// A farmer (or officer) overrides the aerators by hand. Each override is a Command, so it is audited
// and the last one can be undone ("I pressed the wrong button").
/** Returns a warning when an override looks dangerous (for example, fewer aerators while oxygen is low). */
export type OverrideRiskCheck = (pondId: string, from: number, to: number) => string | undefined;
export class ManualOverrideUseCase {
  // Week 10: every override (and undo) is also appended to the tamper-evident decision ledger.
  // Bugfix: the farmer stays in charge, but an override that cuts aeration while oxygen is low now
  // comes back with a warning and is flagged "override.unsafe" in the ledger, instead of a silent 200.
  constructor(private readonly ponds: PondRepository, private readonly aerators: AeratorController, private readonly invoker: CommandInvoker,
    private readonly ledger?: DecisionLedger, private readonly riskOf?: OverrideRiskCheck) {}
  async switch(pondId: string, count: number): Promise<{ pondId: string; running: number; warning?: string }> {
    if (!this.ponds.findById(pondId)) throw new NotFoundError(`Unknown pond ${pondId}`);
    const before = this.aerators.runningIn(pondId);
    await this.invoker.run(new SwitchAeratorsCommand(this.aerators, pondId, count));
    const warning = this.riskOf?.(pondId, before, count);
    this.ledger?.record({ kind: warning ? "override.unsafe" : "override", pondId, ref: `manual-${this.invoker.size()}`,
      detail: warning ? `aerators -> ${count}; ${warning}` : `aerators -> ${count}` });
    return { pondId, running: this.aerators.runningIn(pondId), ...(warning ? { warning } : {}) };
  }
  /** Undoes the last override anywhere (officers only, see routes) or, with a pond, the last one for that pond. */
  async undoLast(pondId?: string): Promise<{ undone: string | null }> {
    if (pondId && !this.ponds.findById(pondId)) throw new NotFoundError(`Unknown pond ${pondId}`);
    const c = await this.invoker.undoLastWhere((cmd) => !pondId || cmd.pondId === pondId);
    if (c) this.ledger?.record({ kind: "override.undo", pondId: c.pondId ?? "?", ref: "undo", detail: c.label });
    return { undone: c?.label ?? null };
  }
  status(pondId: string): { pondId: string; running: number } { return { pondId, running: this.aerators.runningIn(pondId) }; }
  audit(pondId?: string) {
    return this.invoker.auditLog().filter((a) => !pondId || a.pondId === pondId).map((a) => ({ ...a, at: a.at.toISOString() }));
  }
}
