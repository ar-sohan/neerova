import { Request, Response } from "express";
export class HealthController {
  constructor(private readonly version: string, private readonly details: () => Record<string, unknown> = () => ({})) {}
  get = (_req: Request, res: Response): void => {
    res.json({ status: "ok", service: "neerova-backend", version: this.version, uptimeSeconds: Math.round(process.uptime()), ...this.details() });
  };
}
