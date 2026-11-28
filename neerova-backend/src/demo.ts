// Week 2 demo: the same scenarios as Week 1, now driven through the composition root.
import { buildContainer } from "./composition/container";
import { WaterReading } from "./monitoring/WaterReading";
import { Money } from "./shared/Money";

async function demo(): Promise<void> {
  const { clock, recordReading, planNight, payments, sms, config } = buildContainer();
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
