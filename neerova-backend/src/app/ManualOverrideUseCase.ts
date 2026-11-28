import { NotFoundError } from "../shared/errors";
import { PondRepository } from "../ponds/PondRepository";
import { AeratorController } from "../actuation/AeratorController";
import { CommandInvoker } from "../actuation/Command";
import { SwitchAeratorsCommand } from "../actuation/SwitchAeratorsCommand";
// A farmer (or officer) overrides the aerators by hand. Each override is a Command, so it is audited
// and the last one can be undone ("I pressed the wrong button").
export class ManualOverrideUseCase {
  constructor(private readonly ponds: PondRepository, private readonly aerators: AeratorController, private readonly invoker: CommandInvoker) {}
  async switch(pondId: string, count: number): Promise<{ pondId: string; running: number }> {
    if (!this.ponds.findById(pondId)) throw new NotFoundError(`Unknown pond ${pondId}`);
    await this.invoker.run(new SwitchAeratorsCommand(this.aerators, pondId, count));
    return { pondId, running: this.aerators.runningIn(pondId) };
  }
  async undoLast(): Promise<{ undone: string | null }> {
    const c = await this.invoker.undoLast();
    return { undone: c?.label ?? null };
  }
  status(pondId: string): { pondId: string; running: number } { return { pondId, running: this.aerators.runningIn(pondId) }; }
  audit() { return this.invoker.auditLog().map((a) => ({ ...a, at: a.at.toISOString() })); }
}
