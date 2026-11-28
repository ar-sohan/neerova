// SERVERLESS / FaaS (Week 13). Stateless handlers: event in -> result out. The platform (AWS Lambda +
// EventBridge/SQS) provides scaling; heavy setup (the container) happens ONCE per cold start, outside
// the handler. Good fits for Neerova: the dusk planning batch per farm and alert fan-out. Bad fits:
// MQTT ingestion and the edge loop (long-lived connections, sub-second reaction).
export type Handler<E, R> = (event: E) => Promise<R>;

// EventBridge schedule "cron(0 12 * * ? *)" (18:00 Dhaka) -> one invocation per farm.
export interface NightlyPlanningEvent { farmId: string; startHour?: number; }
export interface NightlyPlanningResult { farmId: string; planned: { pondId: string; planId: string; status: string; verdict: string; cost: string | null }[]; failed: { pondId: string; error: string }[]; }
export interface PondLister { findByFarm(farmId: string): { id: string }[]; }
export interface PlanningPort {
  planTonight(cmd: { pondId: string; startHour?: number; freshReading?: boolean }):
    Promise<{ plan: { id: string; status: string }; report: { verdict: string }; cost?: { toString(): string } }>;
}
export function nightlyPlanningHandler(ponds: PondLister, planning: PlanningPort): Handler<NightlyPlanningEvent, NightlyPlanningResult> {
  return async (event) => {
    const result: NightlyPlanningResult = { farmId: event.farmId, planned: [], failed: [] };
    for (const p of ponds.findByFarm(event.farmId)) {
      try {
        const r = await planning.planTonight({ pondId: p.id, startHour: event.startHour, freshReading: true });
        result.planned.push({ pondId: p.id, planId: r.plan.id, status: r.plan.status, verdict: r.report.verdict, cost: r.cost?.toString() ?? null });
      } catch (err) { result.failed.push({ pondId: p.id, error: err instanceof Error ? err.message : String(err) }); } // one bad pond never blocks the farm
    }
    return result;
  };
}
// SQS batch of alerts -> dispatcher. Partial failures are reported back so only failed messages retry.
export interface AlertMessage { messageId: string; severity: "INFO" | "CRITICAL"; to: string; text: string; }
export interface AlertPort { alert(severity: "INFO" | "CRITICAL", to: string, message: string): Promise<void>; }
export function alertFanoutHandler(alerts: AlertPort): Handler<{ Records: AlertMessage[] }, { batchItemFailures: { itemIdentifier: string }[] }> {
  return async (event) => {
    const failures: { itemIdentifier: string }[] = [];
    for (const m of event.Records) { try { await alerts.alert(m.severity, m.to, m.text); } catch { failures.push({ itemIdentifier: m.messageId }); } }
    return { batchItemFailures: failures };
  };
}
