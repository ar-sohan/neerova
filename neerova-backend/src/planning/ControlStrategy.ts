import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { AerationPlanBuilder } from "./AerationPlanBuilder";
import { DoForecaster } from "./DoForecaster";
import { PlanningAgent } from "./PlanningAgent";
// STRATEGY (Week 5). Interchangeable control algorithms for the night. These are also the research
// BASELINES: a fixed timer, a reactive threshold controller, and the cost-minimising heuristic.
// The agent (context) holds one strategy and delegates; it never contains if/else over kinds.
export interface ControlStrategy { readonly name: string; plan(ctx: PlanningContext): AerationSlot[]; }

const builderFor = (ctx: PlanningContext, by: string) =>
  new AerationPlanBuilder().forPond(ctx.pond.id).proposedBy(by).startingAt(ctx.startHour).forHours(ctx.hours);
const mutable = (slots: readonly AerationSlot[]) => slots.map((s) => ({ ...s }));

// What most farmers do today: every aerator on from midnight to dawn.
export class TimerStrategy implements ControlStrategy {
  readonly name = "timer";
  constructor(private readonly fromHour = 0, private readonly toHour = 6) {}
  plan(ctx: PlanningContext): AerationSlot[] {
    const b = builderFor(ctx, this.name);
    for (let h = this.fromHour; h !== this.toHour; h = (h + 1) % 24) b.aerateAt(h, ctx.pond.aerators.length);
    return mutable(b.build().slots);
  }
}
// Aerate (one unit at a time) whenever the NOMINAL forecast would fall under a trigger level.
export class ThresholdStrategy implements ControlStrategy {
  readonly name = "threshold";
  constructor(private readonly forecaster: DoForecaster, private readonly triggerMgL = 4) {}
  plan(ctx: PlanningContext): AerationSlot[] {
    const slots = mutable(builderFor(ctx, this.name).build().slots);
    const max = ctx.pond.aerators.length;
    for (let i = 0; i < slots.length; i++) {
      const f = () => this.forecaster.forecast({ startDoMgL: ctx.reading.dissolvedOxygenMgL, temperatureC: ctx.reading.temperatureC, pond: ctx.pond, slots });
      while (f()[i] < this.triggerMgL && slots[i].aeratorsOn < max) slots[i].aeratorsOn++;
    }
    return slots;
  }
}
// Cheapest: half the aerators, only in the pre-dawn hours. Often unsafe -> the safety layer repairs it.
export class CostMinimisingStrategy implements ControlStrategy {
  readonly name = "cost-minimising";
  constructor(private readonly preDawnHours = 4) {}
  plan(ctx: PlanningContext): AerationSlot[] {
    const half = Math.ceil(ctx.pond.aerators.length / 2);
    return mutable(builderFor(ctx, this.name).aerateLastHours(this.preDawnHours, half).because("aerate only in the pre-dawn low").build().slots);
  }
}
// The Strategy CONTEXT, and a PlanningAgent. The strategy can be swapped at runtime.
export class StrategyPlanningAgent implements PlanningAgent {
  constructor(private strategy: ControlStrategy) {}
  get name(): string { return `strategy:${this.strategy.name}`; }
  setStrategy(s: ControlStrategy): void { this.strategy = s; }
  propose(ctx: PlanningContext): AerationSlot[] { return this.strategy.plan(ctx); }
}
export function controlStrategy(name: string, forecaster: DoForecaster): ControlStrategy {
  switch (name) {
    case "timer": return new TimerStrategy();
    case "threshold": return new ThresholdStrategy(forecaster);
    default: return new CostMinimisingStrategy();
  }
}
