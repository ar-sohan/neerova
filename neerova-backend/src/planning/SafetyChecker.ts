import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { SafetyRule } from "./SafetyRule";
// Propose → VERIFY → act. Deterministic, plain code: it approves, repairs, or rejects an agent's
// proposal. It iterates over whatever rules it is given and never needs editing for a new rule (OCP).
export type Verdict = "APPROVED" | "REPAIRED" | "REJECTED";
export interface SafetyReport { verdict: Verdict; slots: AerationSlot[]; findings: string[]; }
export class SafetyChecker {
  constructor(private readonly rules: SafetyRule[], private readonly maxPasses = 5) {}
  verify(proposal: AerationSlot[], ctx: PlanningContext): SafetyReport {
    let slots = proposal.map((s) => ({ ...s }));
    const findings: string[] = [];
    for (let pass = 0; pass < this.maxPasses; pass++) {
      let changed = false;
      for (const rule of this.rules) {
        const r = rule.evaluate(slots, ctx);
        if (r.ok) continue;
        findings.push(`${rule.name}: ${r.reason}`);
        if (!r.repaired) return { verdict: "REJECTED", slots, findings };
        slots = r.repaired; changed = true; break; // re-check every rule against the repaired plan
      }
      if (!changed) return { verdict: findings.length ? "REPAIRED" : "APPROVED", slots, findings };
    }
    return { verdict: "REJECTED", slots, findings: [...findings, "safety checker did not converge"] };
  }
}
