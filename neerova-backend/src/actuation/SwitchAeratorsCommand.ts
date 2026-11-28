import { Command } from "./Command";
import { AeratorController } from "./AeratorController";
// execute() remembers how many aerators were running, then sets the new count; undo() restores it.
export class SwitchAeratorsCommand implements Command {
  readonly label: string;
  private previous?: number;
  constructor(private readonly controller: AeratorController, private readonly pondId: string, private readonly count: number, private readonly reason = "manual") {
    this.label = `switch-aerators ${pondId} -> ${count} (${reason})`;
  }
  execute(): void { this.previous = this.controller.runningIn(this.pondId); this.controller.setRunning(this.pondId, this.count); }
  undo(): void { if (this.previous !== undefined) this.controller.setRunning(this.pondId, this.previous); }
}
