import { Request, Response, NextFunction, RequestHandler } from "express";
import { createHash, timingSafeEqual } from "crypto";
import { JwtService } from "../../security/JwtService";
import { ApiKeyGuard } from "../../security/ApiKeyGuard";
import { RateLimiter } from "../../security/RateLimiter";
import { Principal, Role, canAccessFarm } from "../../security/Principal";
import { PondRepository } from "../../ponds/PondRepository";
import { PlanReader } from "../../planning/PlanRepository";
// ZERO TRUST pipeline (Week 9): authenticate (401) -> rate limit (429) -> authorise (403) -> validate (400).
// No request is trusted because of where it comes from; every call proves who it is.
const PUBLIC = [/^\/health$/, /^\/auth\//];
const METRICS = /^\/metrics(\/prometheus)?$/;
// Bugfix: a Prometheus scraper cannot log in by SMS, so NEEROVA_METRICS_TOKEN (if set) is accepted as a
// bearer token on the two /metrics routes only, and nowhere else.
export function authenticate(jwt: JwtService, keys: ApiKeyGuard, metricsToken?: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (PUBLIC.some((p) => p.test(req.path))) return next();
    const bearer = req.header("authorization")?.match(/^Bearer (.+)$/)?.[1];
    let principal: Principal | null = null;
    if (bearer && metricsToken && METRICS.test(req.path) && sameSecret(bearer, metricsToken)) principal = { sub: "metrics-scraper", role: "metrics" };
    else if (bearer) { try { principal = jwt.verify(bearer); } catch { principal = null; } }
    else principal = keys.principalFor(req.header("x-api-key"));
    if (!principal) { res.status(401).json({ error: { code: "UNAUTHORIZED", message: "valid bearer token or edge API key required" } }); return; }
    res.locals.principal = principal;
    next();
  };
}
export function rateLimit(limiter: RateLimiter): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = (res.locals.principal as Principal | undefined)?.sub ?? req.ip ?? "anon";
    if (!limiter.tryConsume(key)) { res.status(429).json({ error: { code: "RATE_LIMITED", message: "rate limit exceeded" } }); return; }
    next();
  };
}
const forbidden = (res: Response) => res.status(403).json({ error: { code: "FORBIDDEN", message: "not your farm" } });
const principalOf = (res: Response) => res.locals.principal as Principal | undefined;
// Route-parameter guards: a farmer may only touch ponds and plans of their own farm.
export function farmGuard() {
  return (_req: Request, res: Response, next: NextFunction, farmId: string): void => {
    const p = principalOf(res); if (p && !canAccessFarm(p, farmId)) { forbidden(res); return; } next();
  };
}
export function pondGuard(ponds: PondRepository) {
  return (_req: Request, res: Response, next: NextFunction, pondId: string): void => {
    const p = principalOf(res), pond = ponds.findById(pondId);
    if (p && pond && !canAccessFarm(p, pond.farmId)) { forbidden(res); return; } next();
  };
}
export function planGuard(plans: PlanReader, ponds: PondRepository) {
  return (_req: Request, res: Response, next: NextFunction, planId: string): void => {
    const p = principalOf(res), plan = plans.findById(planId), pond = plan && ponds.findById(plan.pondId);
    if (p && pond && !canAccessFarm(p, pond.farmId)) { forbidden(res); return; } next();
  };
}
/** Edge boxes may only post readings; they cannot plan, override or read audit logs. */
export function edgeScope(): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const p = principalOf(res);
    if (p?.role === "edge" && !(req.method === "POST" && /^\/ponds\/[^/]+\/readings$/.test(req.path))) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: "edge keys may only submit readings" } }); return;
    }
    next();
  };
}
export type ParamGuard = (req: Request, res: Response, next: NextFunction, value: string) => void;

/**
 * Bugfix: routes that are not about one farm (the global undo and audit log, the canary switch, the
 * agent trace, the ledger check, metrics) were open to ANY signed-in user, so one farmer could undo
 * another farm's aerator switch or push the new planner to every pond. They now need one of `roles`.
 */
export function requireRole(...roles: Role[]): RequestHandler {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const p = principalOf(res);
    if (p && !roles.includes(p.role)) {
      res.status(403).json({ error: { code: "FORBIDDEN", message: `only ${roles.join(" or ")} accounts may use this` } }); return;
    }
    next();
  };
}
function sameSecret(a: string, b: string): boolean {
  const x = createHash("sha256").update(a).digest(), y = createHash("sha256").update(b).digest();
  return timingSafeEqual(x, y);
}
