import { Request, Response, NextFunction } from "express";
import { Agent } from "../../ai/Agent";
import { ReActPlanningAgent } from "../../ai/ReActPlanningAgent";
import { ValidationError } from "../../shared/errors";
export class AdvisorController {
  constructor(private readonly advisor: Agent, private readonly planner?: ReActPlanningAgent) {}
  ask = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const q = req.body?.question;
      if (typeof q !== "string" || !q.trim()) throw new ValidationError("question is required");
      const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : undefined;
      res.json({ agent: this.advisor.name, answer: await this.advisor.handle(q, sessionId) });
    } catch (err) { next(err); }
  };
  lastPlannerTrace = (_req: Request, res: Response): void => {
    const t = this.planner?.lastTrace;
    res.json(t ? { model: this.planner!.name, steps: t.steps, toolCalls: t.toolCalls, transcript: t.transcript.slice(3) } : { message: "no agent run yet" });
  };
}
