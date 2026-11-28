import { ValidationError } from "../shared/errors";
import { AerationSlot, nightSlots } from "./AerationSlot";
// BUILDER (Week 3, owner: Md Arif Shahriar). A night plan has many optional parts (start hour,
// length, which hours run how many aerators, notes). Instead of a telescoping constructor, callers
// build it step by step with a fluent API; build() validates and returns an immutable proposal.
export interface PlanProposal { readonly pondId: string; readonly proposedBy: string; readonly slots: readonly AerationSlot[]; readonly rationale: string; }

export class AerationPlanBuilder {
  private _pondId?: string;
  private _proposedBy = "manual";
  private _startHour = 18;
  private _hours = 12;
  private readonly _settings: { index: number; count: number }[] = [];
  private _rationale = "";

  forPond(pondId: string): this { this._pondId = pondId; return this; }
  proposedBy(name: string): this { this._proposedBy = name; return this; }
  startingAt(hour: number): this {
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new ValidationError("start hour must be 0–23");
    this._startHour = hour; return this;
  }
  forHours(n: number): this {
    if (!Number.isInteger(n) || n < 1 || n > 24) throw new ValidationError("hours must be 1–24");
    this._hours = n; return this;
  }
  /** Run `count` aerators during the clock hour `hour` (e.g. 2 = 02:00–03:00). */
  aerateAt(hour: number, count: number): this { this._settings.push({ index: this.indexOf(hour), count }); return this; }
  /** Run `count` aerators during the last `n` hours of the plan (the classic pre-dawn window). */
  aerateLastHours(n: number, count: number): this {
    for (let i = Math.max(0, this._hours - n); i < this._hours; i++) this._settings.push({ index: i, count });
    return this;
  }
  allNight(count: number): this { for (let i = 0; i < this._hours; i++) this._settings.push({ index: i, count }); return this; }
  because(rationale: string): this { this._rationale = rationale; return this; }

  build(): PlanProposal {
    if (!this._pondId) throw new ValidationError("pondId is required");
    const slots = nightSlots(this._startHour, this._hours);
    for (const s of this._settings) {
      if (s.index < 0 || s.index >= this._hours) throw new ValidationError("aeration hour is outside the plan window");
      if (!Number.isInteger(s.count) || s.count < 0) throw new ValidationError("aerator count must be a non-negative integer");
      slots[s.index] = { ...slots[s.index], aeratorsOn: s.count };
    }
    return Object.freeze({ pondId: this._pondId, proposedBy: this._proposedBy,
      slots: Object.freeze(slots.map((s) => Object.freeze(s))), rationale: this._rationale });
  }
  private indexOf(hour: number): number { return (hour - this._startHour + 24) % 24; }
}
