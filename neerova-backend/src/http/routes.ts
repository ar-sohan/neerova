import { Router } from "express";
import { HealthController } from "./controllers/HealthController";
import { PondController } from "./controllers/PondController";
import { ReadingController } from "./controllers/ReadingController";
import { PlanController } from "./controllers/PlanController";
import { ActuationController } from "./controllers/ActuationController";
export interface Controllers { health: HealthController; pond: PondController; reading: ReadingController; plan: PlanController; actuation: ActuationController; }
export function buildRouter(c: Controllers): Router {
  const r = Router();
  r.get("/health", c.health.get);
  r.get("/farms/:farmId/ponds", c.pond.listByFarm);
  r.get("/ponds/:pondId", c.pond.get);
  r.get("/ponds/:pondId/feeding/ration", c.pond.ration);
  r.post("/ponds/:pondId/readings", c.reading.create);
  r.get("/ponds/:pondId/readings/latest", c.reading.latest);
  r.post("/ponds/:pondId/plans", c.plan.create);
  r.get("/plans/:planId", c.plan.get);
  r.get("/plans/:planId/cost-breakdown", c.plan.costBreakdown);
  r.post("/plans/:planId/activate", c.plan.activate);
  r.get("/ponds/:pondId/aerators", c.actuation.status);
  r.post("/ponds/:pondId/aerators", c.actuation.switch);
  r.post("/actuation/undo", c.actuation.undo);
  r.get("/actuation/audit", c.actuation.audit);
  return r;
}
