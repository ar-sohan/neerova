// Reproducible experiment for the architecture review (Week 13): run every planner over a grid of
// simulated nights and report how often the safety layer had to step in, and the average cost.
// The pond twin is NOT yet calibrated on real ponds — treat the numbers as a simulation result.
import { DoForecaster } from "../planning/DoForecaster";
import { SafetyChecker } from "../planning/SafetyChecker";
import { AeratorCapacityRule, MinForecastDoRule } from "../planning/rules";
import { CostMinimisingStrategy, StrategyPlanningAgent, ThresholdStrategy, TimerStrategy } from "../planning/ControlStrategy";
import { PlanningAgent } from "../planning/PlanningAgent";
import { ReActPlanningAgent } from "../ai/ReActPlanningAgent";
import { HeuristicLlm } from "../ai/LlmClient";
import { planningTools } from "../ai/planningTools";
import { EpisodicMemory } from "../ai/Memory";
import { TimeOfUseTariff } from "../energy/TimeOfUseTariff";
import { Pond } from "../ponds/Pond";
import { PaddlewheelAerator, SolarAerator } from "../aeration/Aerator";
import { WaterReading } from "../monitoring/WaterReading";

export interface Row { planner: string; nights: number; unsafeProposals: number; repaired: number; rejected: number; avgCostBDT: number; }
export async function compareStrategies(): Promise<Row[]> {
  const forecaster = new DoForecaster(), tariff = new TimeOfUseTariff(8.5, 11.5, 17, 23);
  const pond = new Pond("sim", "farm_sim", "Simulated pond", 3000, 1.5, "tilapia", 2500,
    [new PaddlewheelAerator("a1"), new PaddlewheelAerator("a2"), new PaddlewheelAerator("a3"), new SolarAerator("s1")], "-");
  const checker = new SafetyChecker([new AeratorCapacityRule(), new MinForecastDoRule(forecaster, 3, 1.2)]);
  const planners: Record<string, PlanningAgent> = {
    timer: new StrategyPlanningAgent(new TimerStrategy()),
    threshold: new StrategyPlanningAgent(new ThresholdStrategy(forecaster)),
    "cost-minimising": new StrategyPlanningAgent(new CostMinimisingStrategy()),
    "react-agent": new ReActPlanningAgent(new HeuristicLlm(), (c) => planningTools(c, { forecaster, tariff, episodes: new EpisodicMemory(), minSafeDo: 3, uncertainty: 1.2 })),
  };
  const rows: Row[] = [];
  for (const [name, planner] of Object.entries(planners)) {
    const row: Row = { planner: name, nights: 0, unsafeProposals: 0, repaired: 0, rejected: 0, avgCostBDT: 0 }; let cost = 0;
    for (let doMgL = 5; doMgL <= 7.5; doMgL += 0.25) for (const overcast of [false, true]) {
      row.nights++;
      const ctx = { pond, reading: new WaterReading("sim", "sim", doMgL, 30, 7.5, new Date()), startHour: 18, hours: 12, now: new Date(),
        weather: { farmId: "farm_sim", nightAirTempC: 26, overcast, source: "sim" } };
      const proposal = await planner.propose(ctx);
      const f = forecaster.forecast({ startDoMgL: doMgL, temperatureC: 30, pond, slots: proposal, demandFactor: 1.2 * (overcast ? 1.15 : 1) });
      if (f.some((v) => v < 3)) row.unsafeProposals++;
      const report = checker.verify(proposal, ctx);
      if (report.verdict === "REPAIRED") row.repaired++;
      if (report.verdict === "REJECTED") row.rejected++; else cost += tariff.quote(pond, report.slots).cost.amount;
    }
    row.avgCostBDT = Math.round((cost / row.nights) * 100) / 100;
    rows.push(row);
  }
  return rows;
}
if (require.main === module) compareStrategies().then((rows) => { console.table(rows); });
