import { AerationSlot } from "../planning/AerationSlot";
import { Agent } from "./Agent";
// GUARDRAILS (Week 11) — defence in depth around non-deterministic components.
//   * PlanOutputGuard: the planning agent's answer must be well-formed JSON with the right shape
//     BEFORE it even reaches the safety layer (which remains the final, physics-based guardrail).
//   * InputGuard / OutputGuard: the advisor chat blocks prompt injection, card/NID numbers and
//     unsafe outputs (credentials, dangerous chemical dosing advice).
export class GuardrailViolation extends Error { constructor(m: string) { super(m); this.name = "GuardrailViolation"; } }
export class PlanOutputGuard {
  parse(raw: string, hours: number, maxAerators: number, startHour: number): AerationSlot[] {
    let data: unknown;
    try { data = JSON.parse(raw); } catch { throw new GuardrailViolation("agent answer is not valid JSON"); }
    const slots = (data as { slots?: unknown }).slots;
    if (!Array.isArray(slots) || slots.length !== hours) throw new GuardrailViolation(`agent must return exactly ${hours} slots`);
    if (!slots.every((n) => Number.isInteger(n) && n >= 0 && n <= maxAerators)) throw new GuardrailViolation(`each slot must be an integer 0–${maxAerators}`);
    return (slots as number[]).map((n, i) => ({ hour: (startHour + i) % 24, aeratorsOn: n }));
  }
}
export interface GuardResult { allowed: boolean; reason?: string; }
export interface Guardrail { check(text: string): GuardResult; }
export class InputGuard implements Guardrail {
  private readonly patterns: [RegExp, string][] = [
    [/ignore (all )?(previous|prior|above) (instructions|rules)/i, "prompt injection"],
    [/(system prompt|developer message|jailbreak)/i, "prompt injection"],
    [/\b\d{13,19}\b/, "card or national ID number"],
  ];
  check(text: string): GuardResult {
    if (text.length > 1000) return { allowed: false, reason: "question too long" };
    for (const [p, why] of this.patterns) if (p.test(text)) return { allowed: false, reason: why };
    return { allowed: true };
  }
}
export class OutputGuard implements Guardrail {
  private readonly banned = [/password/i, /api[_ -]?key/i, /secret/i, /\b(potassium permanganate|formalin|malachite green)\b.*\b\d+\s?(ppm|mg)/i];
  check(text: string): GuardResult {
    for (const p of this.banned) if (p.test(text)) return { allowed: false, reason: "unsafe content" };
    return { allowed: true };
  }
}
// Decorator: wraps any chat agent with an input gate and an output gate.
export class GuardedAgent implements Agent {
  readonly name: string;
  constructor(private readonly inner: Agent, private readonly input: Guardrail, private readonly output: Guardrail) { this.name = `guarded(${inner.name})`; }
  async handle(query: string, sessionId?: string): Promise<string> {
    const i = this.input.check(query);
    if (!i.allowed) return `Request refused: ${i.reason}.`;
    const answer = await this.inner.handle(query, sessionId);
    return this.output.check(answer).allowed ? answer : "Response withheld by safety policy. Please contact your extension officer.";
  }
}
