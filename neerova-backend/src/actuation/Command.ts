// COMMAND (Week 5). An action becomes an object: it can be executed, queued, logged and undone.
// The invoker keeps the history (for undo) and an audit trail of every executed command.
// Bugfix: a command may name the pond it acts on, so undo and the audit trail can be scoped to one
// pond (and so to one farm). Before, POST /actuation/undo undid the last command of ANY farm.
export interface Command { readonly label: string; readonly pondId?: string; execute(): Promise<void> | void; undo(): Promise<void> | void; }
export interface AuditEntry { label: string; pondId?: string; action: "execute" | "undo"; at: Date; }
export class CommandInvoker {
  private readonly history: Command[] = [];
  private readonly audit: AuditEntry[] = [];
  constructor(private readonly clock: { now(): Date } = { now: () => new Date() }) {}
  async run(command: Command): Promise<void> {
    await command.execute(); this.history.push(command);
    this.audit.push({ label: command.label, pondId: command.pondId, action: "execute", at: this.clock.now() });
  }
  async undoLast(): Promise<Command | undefined> { return this.undoLastWhere(() => true); }
  /** Undoes the most recent command that matches, e.g. the last one for a given pond. */
  async undoLastWhere(match: (c: Command) => boolean): Promise<Command | undefined> {
    let i = this.history.length - 1;
    while (i >= 0 && !match(this.history[i])) i--;
    if (i < 0) return undefined;
    const [command] = this.history.splice(i, 1);
    await command.undo();
    this.audit.push({ label: command.label, pondId: command.pondId, action: "undo", at: this.clock.now() });
    return command;
  }
  size(): number { return this.history.length; }
  auditLog(): readonly AuditEntry[] { return this.audit; }
}
