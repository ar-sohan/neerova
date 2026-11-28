import { PlanningContext } from "../planning/PlanningContext";
import { DoForecaster } from "../planning/DoForecaster";
import { TariffPolicy } from "../energy/TariffPolicy";
import { ToolRegistry } from "./Tool";
import { EpisodicMemory } from "./Memory";
// The planning agent's toolbox for ONE pond and ONE night. Every tool is read-only or "what-if".
export function planningTools(ctx: PlanningContext, deps: { forecaster: DoForecaster; tariff: TariffPolicy; episodes: EpisodicMemory; minSafeDo: number; uncertainty: number }): ToolRegistry {
  const toSlots = (csv: string) => csv.split(",").map((s, i) => ({ hour: (ctx.startHour + i) % 24, aeratorsOn: Number(s.trim()) || 0 }));
  return new ToolRegistry()
    .register({ name: "recall_episodes", description: "previous nights for this pond (verdicts from the safety layer)",
      run: () => JSON.stringify(deps.episodes.recall(ctx.pond.id)) })
    .register({ name: "get_conditions", description: "tonight's DO, temperature, weather, aerator count and plan length",
      run: () => JSON.stringify({ pondId: ctx.pond.id, species: ctx.pond.species, doMgL: ctx.reading.dissolvedOxygenMgL, tempC: ctx.reading.temperatureC,
        overcast: ctx.weather?.overcast ?? false, aerators: ctx.pond.aerators.length, hours: ctx.hours, startHour: ctx.startHour, minSafeDo: deps.minSafeDo }) })
    .register({ name: "forecast_do", description: "what-if: pessimistic DO forecast for a comma-separated list of aerators per hour",
      run: (input) => {
        const slots = toSlots(input);
        const f = deps.forecaster.forecast({ startDoMgL: ctx.reading.dissolvedOxygenMgL, temperatureC: ctx.reading.temperatureC, pond: ctx.pond, slots,
          demandFactor: deps.uncertainty * (ctx.weather?.overcast ? 1.15 : 1) });
        return JSON.stringify({ minDo: Math.min(...f), firstBelow: f.findIndex((v) => v < deps.minSafeDo) });
      } })
    .register({ name: "quote_cost", description: "electricity cost of a comma-separated plan",
      run: (input) => { const q = deps.tariff.quote(ctx.pond, toSlots(input)); return JSON.stringify({ kwh: q.kwh, cost: q.cost.toString() }); } });
}
