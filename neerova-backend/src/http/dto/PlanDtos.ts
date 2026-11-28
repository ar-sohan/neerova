import { AerationPlan } from "../../planning/AerationPlan";
import { SafetyReport } from "../../planning/SafetyChecker";
import { ValidationError } from "../../shared/errors";
export interface PlanBody { startHour?: unknown; hours?: unknown; freshReading?: unknown; }
export function parsePlanRequest(body: PlanBody): { startHour?: number; hours?: number; freshReading?: boolean } {
  const out: { startHour?: number; hours?: number; freshReading?: boolean } = {};
  if (body.freshReading !== undefined) {
    if (typeof body.freshReading !== "boolean") throw new ValidationError("freshReading must be true or false");
    out.freshReading = body.freshReading;
  }
  if (body.startHour !== undefined) {
    if (typeof body.startHour !== "number" || !Number.isInteger(body.startHour) || body.startHour < 0 || body.startHour > 23)
      throw new ValidationError("startHour must be an integer 0–23");
    out.startHour = body.startHour;
  }
  if (body.hours !== undefined) {
    if (typeof body.hours !== "number" || !Number.isInteger(body.hours) || body.hours < 1 || body.hours > 24)
      throw new ValidationError("hours must be an integer 1–24");
    out.hours = body.hours;
  }
  return out;
}
export function planResponse(plan: AerationPlan, report?: SafetyReport) {
  return {
    planId: plan.id, pondId: plan.pondId, status: plan.status, proposedBy: plan.proposedBy,
    ...(report ? { verdict: report.verdict } : {}), findings: plan.notes,
    slots: plan.slots, energyKwh: plan.energyKwh,
    cost: plan.cost ? { amount: plan.cost.amount, currency: plan.cost.currency } : null,
  };
}
