// Week 4 demo: structural patterns (Adapter, Facade, Proxy, Decorator, Composite) + Week 3 recap.
import { buildContainer } from "./composition/container";
import { WaterReading } from "./monitoring/WaterReading";
import { Money } from "./shared/Money";
import { AerationPlanBuilder } from "./planning/AerationPlanBuilder";
import { speciesProfileFactory } from "./species/SpeciesProfileFactory";
import { DatabasePool } from "./infrastructure/DatabasePool";

async function demo(): Promise<void> {
  const { clock, recordReading, planNight, payments, sms, config, pool, facade, sensors, readingCache } = buildContainer();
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
