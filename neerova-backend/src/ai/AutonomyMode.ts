import { AppError } from "../shared/errors";
// HUMAN-IN-THE-LOOP (Week 11). How much the system may do on its own, per deployment:
//   SHADOW      plans are produced and logged, never activated (field trials, first weeks on a farm)
//   SUPERVISED  a plan is activated only after the farmer confirms it in the app
//   AUTONOMOUS  approved plans are activated directly (the safety layer still verifies every plan)
export type AutonomyMode = "SHADOW" | "SUPERVISED" | "AUTONOMOUS";
export class AwaitingHumanError extends AppError { constructor(m: string) { super(m, 409, "AWAITING_HUMAN"); } }
export function parseAutonomy(v: string | undefined): AutonomyMode {
  const m = (v ?? "AUTONOMOUS").toUpperCase();
  return m === "SHADOW" || m === "SUPERVISED" ? m : "AUTONOMOUS";
}
export function assertMayActivate(mode: AutonomyMode, farmerConfirmedBy?: string): void {
  if (mode === "SHADOW") throw new AwaitingHumanError("shadow mode: plans are recorded for comparison only and are not activated");
  if (mode === "SUPERVISED" && !farmerConfirmedBy) throw new AwaitingHumanError("supervised mode: the farmer must confirm this plan first");
}
