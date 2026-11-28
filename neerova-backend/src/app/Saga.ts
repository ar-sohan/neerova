import { Logger } from "../shared/types";
// SAGA (Week 6, orchestration style). Runs local steps in order; if one fails, every step that
// already completed is compensated in REVERSE order. Consistency across services without a
// distributed lock or two-phase commit.
export interface SagaStep { name: string; action: () => Promise<void>; compensation: () => Promise<void>; }
export class SagaFailedError extends Error {
  constructor(public readonly failedStep: string, public readonly reason: unknown, public readonly compensated: string[]) {
    super(`Saga failed at step '${failedStep}': ${reason instanceof Error ? reason.message : String(reason)}`);
    this.name = "SagaFailedError";
  }
}
export class Saga {
  constructor(private readonly steps: SagaStep[], private readonly logger?: Logger) {}
  async run(): Promise<void> {
    const done: SagaStep[] = [];
    for (const step of this.steps) {
      try { await step.action(); done.push(step); this.logger?.info("saga.step_ok", { step: step.name }); }
      catch (err) {
        this.logger?.warn("saga.step_failed", { step: step.name });
        const compensated: string[] = [];
        for (const completed of [...done].reverse()) {
          try { await completed.compensation(); compensated.push(completed.name); this.logger?.info("saga.compensated", { step: completed.name }); }
          catch { this.logger?.error("saga.compensation_failed", { step: completed.name }); }
        }
        throw new SagaFailedError(step.name, err, compensated);
      }
    }
  }
}
