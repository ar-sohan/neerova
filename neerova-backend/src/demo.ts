// Week 5 demo: behavioural patterns (Strategy, Observer, Command, Template Method, State), then Weeks 3-4 recaps.
import { buildContainer } from "./composition/container";
import { WaterReading } from "./monitoring/WaterReading";
import { Money } from "./shared/Money";
import { AerationPlanBuilder } from "./planning/AerationPlanBuilder";
import { speciesProfileFactory } from "./species/SpeciesProfileFactory";
import { DatabasePool } from "./infrastructure/DatabasePool";
import { TimerStrategy, ThresholdStrategy, CostMinimisingStrategy } from "./planning/ControlStrategy";
import { DoForecaster } from "./planning/DoForecaster";
import { aeratorHours } from "./planning/AerationSlot";
import { ScheduledFeedingSession } from "./feeding/FeedingSession";
import { AutoFeeder } from "./feeding/AutoFeeder";

async function demo(): Promise<void> {
  const { clock, recordReading, planNight, payments, sms, config, pool, facade, sensors, readingCache, agent, analytics, override } = buildContainer();
  console.log("\n=== Week 5 behavioural patterns ===");
  await recordReading.execute(new WaterReading("pond_01", "node_01", 7.0, 30, 7.6, clock.now()));
  for (const s of [new TimerStrategy(), new ThresholdStrategy(new DoForecaster()), new CostMinimisingStrategy()]) {
    agent.setStrategy(s);
    const out = await planNight.execute({ pondId: "pond_01" });
    console.log(`Strategy ${s.name.padEnd(16)} final plan ${aeratorHours(out.report.verdict === "REJECTED" ? [] : out.plan.slots)} aerator-h -> ${out.report.verdict.padEnd(8)} cost ${out.cost?.toString()}`);
  }
  console.log(`Observer analytics: ${JSON.stringify(analytics.stats())}`);
  await override.switch("pond_01", 4); await override.switch("pond_01", 1);
  await override.undoLast();
  console.log(`Command: after switch 4, switch 1, undo -> running ${override.status("pond_01").running}; audit ${override.audit().length} entries`);
  const session = new ScheduledFeedingSession(readingCache, new AutoFeeder(), () => 75, 3).run("pond_01");
  console.log(`Template Method feeding session: ${session.dispensedKg} kg (${session.reason})`);
  console.log("\n=== Week 3 creational patterns ===");
  console.log(`Singleton: same pool? ${pool === DatabasePool.getInstance()} (max ${pool.stats().max} connections)`);
  for (const sp of ["tilapia", "pangasius", "shrimp"]) {
    const f = speciesProfileFactory(sp);
    console.log(`Abstract Factory [${sp}]: min safe DO ${f.createOxygenThresholds().minSafeDoMgL} mg/L, feed ${f.createFeedingPolicy().feedRatePct}% biomass`);
  }
  const manual = new AerationPlanBuilder().forPond("pond_01").proposedBy("farmer").startingAt(18).forHours(12).aerateLastHours(6, 3).build();
  console.log(`Builder: manual plan ${manual.slots.map((s) => s.aeratorsOn).join("")} (one digit per hour)`);
  console.log("\n=== Week 4 structural patterns ===");
  const probe = sensors.readNow("pond_02");
  console.log(`Adapter: legacy probe -> ${probe.dissolvedOxygenMgL} mg/L at ${probe.temperatureC} °C`);
  const tonight = await facade.planTonight({ pondId: "pond_02", freshReading: true });
  console.log(`Facade: planTonight(pond_02) -> ${tonight.plan.status} (${tonight.report.verdict})`);
  if (tonight.plan.status === "APPROVED") console.log("Composite cost breakdown:\n" + facade.costBreakdown(tonight.plan.id).print(1));
  readingCache.latest("pond_02"); readingCache.latest("pond_02");
  console.log(`Proxy: reading cache ${JSON.stringify(readingCache.stats())}`);

  console.log("\n=== Night plan: propose -> verify -> act ===");
  await recordReading.execute(new WaterReading("pond_01", "node_01", 7.0, 30, 7.6, clock.now()));
  const { plan, report, cost } = await planNight.execute({ pondId: "pond_01" });
  console.log(`verdict ${report.verdict}; ${report.findings.join("; ") || "no findings"}`);
  console.log(`slots: ${plan.slots.map((s) => `${String(s.hour).padStart(2, "0")}h:${s.aeratorsOn}`).join(" ")}`);
  console.log(`energy ${plan.energyKwh} kWh, cost ${cost?.toString()}`);

  console.log("\n=== Critical reading -> push + SMS ===");
  await recordReading.execute(new WaterReading("pond_01", "node_01", 1.6, 31, 7.2, clock.now()));
  console.log(sms.outbox[sms.outbox.length - 1]?.message);

  console.log("\n=== Subscription via bKash ===");
  const r = await payments.chargeSubscription("farm_01", "2026-12", Money.of(config.subscriptionFee));
  console.log(`charged: ${r.reference}\n`);
}
demo().catch((err) => { console.error("Demo failed:", err instanceof Error ? err.message : err); process.exit(1); });
