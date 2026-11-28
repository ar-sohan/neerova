// COMMAND (Week 5). An action becomes an object: it can be executed, queued, logged and undone.
// The invoker keeps the history (for undo) and an audit trail of every executed command.
export interface Command { readonly label: string; execute(): Promise<void> | void; undo(): Promise<void> | void; }
export interface AuditEntry { label: string; action: "execute" | "undo"; at: Date; }
export class CommandInvoker {
  private readonly history: Command[] = [];
  private readonly audit: AuditEntry[] = [];
  constructor(private readonly clock: { now(): Date } = { now: () => new Date() }) {}
  async run(command: Command): Promise<void> {
    await command.execute(); this.history.push(command);
    this.audit.push({ label: command.label, action: "execute", at: this.clock.now() });
  }
  async undoLast(): Promise<Command | undefined> {
    const command = this.history.pop();
    if (command) { await command.undo(); this.audit.push({ label: command.label, action: "undo", at: this.clock.now() }); }
    return command;
  }
  size(): number { return this.history.length; }
  auditLog(): readonly AuditEntry[] { return this.audit; }
}
