import { Clock } from "../shared/types";
import { randomUUID } from "crypto";
// OBSERVABILITY — traces pillar (Week 9). A traceId follows one request across every hop (API ->
// planner -> safety -> edge) and is written into every log line, so logs, metrics and traces correlate.
export interface Span { name: string; traceId: string; end(): number; }
export class Tracer {
  private readonly finished: { name: string; traceId: string; durationMs: number }[] = [];
  constructor(private readonly clock: Clock = { now: () => new Date() }) {}
  newTraceId(): string { return randomUUID(); }
  startSpan(name: string, traceId: string = this.newTraceId()): Span {
    const start = this.clock.now().getTime(); const finished = this.finished, clock = this.clock;
    return { name, traceId, end(): number { const d = clock.now().getTime() - start; finished.push({ name, traceId, durationMs: d }); return d; } };
  }
  spans(traceId?: string) { return this.finished.filter((s) => !traceId || s.traceId === traceId); }
}
