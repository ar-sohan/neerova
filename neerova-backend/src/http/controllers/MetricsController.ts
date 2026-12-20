import { Request, Response } from "express";
import { MetricsRegistry } from "../../observability/MetricsRegistry";
export class MetricsController {
  constructor(private readonly metrics: MetricsRegistry, private readonly extra: () => Record<string, unknown> = () => ({})) {}
  get = (_req: Request, res: Response): void => { res.json({ ...this.metrics.snapshot(), ...this.extra() }); };
  prometheus = (_req: Request, res: Response): void => { res.type("text/plain; version=0.0.4").send(this.metrics.toPrometheus()); };
}
