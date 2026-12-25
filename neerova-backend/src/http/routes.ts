import { RequestHandler, Router } from "express";
import { HealthController } from "./controllers/HealthController";
import { PondController } from "./controllers/PondController";
import { ReadingController } from "./controllers/ReadingController";
import { PlanController } from "./controllers/PlanController";
import { ActuationController } from "./controllers/ActuationController";
import { AuthController } from "./controllers/AuthController";
import { MetricsController } from "./controllers/MetricsController";
import { LedgerController } from "./controllers/LedgerController";
import { AdvisorController } from "./controllers/AdvisorController";
import { DeployController } from "./controllers/DeployController";
import { ParamGuard } from "./middleware/security";
// Bugfix: officerOnly / metricsReaders guard the routes that are not about one farm (no-ops when security is off).
export interface RouteGuards { farmId?: ParamGuard; pondId?: ParamGuard; planId?: ParamGuard; officerOnly?: RequestHandler; metricsReaders?: RequestHandler; }
export interface Controllers { health: HealthController; pond: PondController; reading: ReadingController; plan: PlanController; actuation: ActuationController; auth: AuthController; metrics: MetricsController; ledger: LedgerController; advisor: AdvisorController; deploy: DeployController; }
export function buildRouter(c: Controllers, guards: RouteGuards = {}): Router {
  const r = Router();
  // Week 9: authorisation guards run whenever a route has :farmId / :pondId / :planId.
  if (guards.farmId) r.param("farmId", guards.farmId);
  if (guards.pondId) r.param("pondId", guards.pondId);
  if (guards.planId) r.param("planId", guards.planId);
  const pass: RequestHandler = (_req, _res, next) => next();
  const officer = guards.officerOnly ?? pass, scraper = guards.metricsReaders ?? pass;
  r.get("/health", c.health.get);
  r.get("/metrics", scraper, c.metrics.get);
  r.get("/metrics/prometheus", scraper, c.metrics.prometheus);
  r.post("/auth/otp/request", c.auth.request);
  r.post("/auth/otp/verify", c.auth.verify);
  r.post("/auth/google", c.auth.google);
  r.get("/farms/:farmId/ponds", c.pond.listByFarm);
  r.get("/ponds/:pondId", c.pond.get);
  r.get("/ponds/:pondId/feeding/ration", c.pond.ration);
  r.post("/ponds/:pondId/readings", c.reading.create);
  r.get("/ponds/:pondId/readings/latest", c.reading.latest);
  r.post("/ponds/:pondId/plans", c.plan.create);
  r.get("/plans/:planId", c.plan.get);
  r.get("/plans/:planId/cost-breakdown", c.plan.costBreakdown);
  r.post("/plans/:planId/confirm", c.plan.confirm);
  r.post("/plans/:planId/activate", c.plan.activate);
  r.post("/advisor", c.advisor.ask);
  r.get("/agent/trace", officer, c.advisor.lastPlannerTrace);
  r.get("/deploy/canary", officer, c.deploy.status);
  r.post("/deploy/canary", officer, c.deploy.promote);
  r.get("/ponds/:pondId/aerators", c.actuation.status);
  r.post("/ponds/:pondId/aerators", c.actuation.switch);
  r.post("/ponds/:pondId/aerators/undo", c.actuation.undoPond);
  r.get("/ponds/:pondId/aerators/audit", c.actuation.auditPond);
  r.post("/actuation/undo", officer, c.actuation.undo);
  r.get("/actuation/audit", officer, c.actuation.audit);
  r.get("/ledger/verify", officer, c.ledger.verify);
  r.get("/ponds/:pondId/decisions", c.ledger.decisions);
  return r;
}
