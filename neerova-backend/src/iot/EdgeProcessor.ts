import { TopicBroker } from "./TopicBroker";
import { TelemetryMsg, parsePondTopic, topic } from "./MqttTopics";
// EDGE PROCESSING (Week 10) on the farm's Raspberry Pi. Three jobs, in order of latency:
//   1. React locally: a critical DO sample triggers an aerator command in milliseconds — no cloud.
//   2. Filter: forward a sample only if DO moved more than the deadband (or the heartbeat is due),
//      which cuts 3G data cost.
//   3. Buffer while the cloud link is down and flush on reconnect (offline-first).
export interface ForwardedReading { farmId: string; pondId: string; msg: TelemetryMsg; }
export class EdgeProcessor {
  private readonly lastSent = new Map<string, { doMgL: number | null; ts: number }>();
  private buffer: ForwardedReading[] = [];
  private online = true;
  private cmdSeq = 0;
  stats = { received: 0, forwarded: 0, filtered: 0, localCommands: 0 };
  constructor(
    private readonly broker: TopicBroker, private readonly forward: (r: ForwardedReading) => void | Promise<void>,
    private readonly opts: { deadbandMgL: number; heartbeatMs: number; criticalDoMgL: number; aeratorsFor: (pondId: string) => number },
  ) {
    broker.subscribe("farm/+/pond/+/telemetry", (t, p) => this.onTelemetry(t, p as TelemetryMsg));
  }
  setOnline(up: boolean): void { const was = this.online; this.online = up; if (up && !was) void this.flush(); }
  bufferedCount(): number { return this.buffer.length; }
  private onTelemetry(t: string, msg: TelemetryMsg): void {
    const where = parsePondTopic(t); if (!where) return;
    this.stats.received++;
    if (msg.doMgL !== null && msg.doMgL < this.opts.criticalDoMgL) {            // 1. local reaction
      this.stats.localCommands++;
      this.broker.publish(topic.cmd(where.farmId, where.pondId),
        { commandId: `edge-${++this.cmdSeq}`, aeratorsOn: this.opts.aeratorsFor(where.pondId), reason: "edge: DO critical" }, 2);
    }
    const key = `${where.farmId}/${where.pondId}`, last = this.lastSent.get(key);
    const changed = !last || last.doMgL === null || msg.doMgL === null || Math.abs(msg.doMgL - last.doMgL) >= this.opts.deadbandMgL;
    const heartbeat = !last || msg.ts - last.ts >= this.opts.heartbeatMs;
    if (!changed && !heartbeat && msg.doMgL! >= this.opts.criticalDoMgL) { this.stats.filtered++; return; } // 2. filter
    this.lastSent.set(key, { doMgL: msg.doMgL, ts: msg.ts });
    const r = { farmId: where.farmId, pondId: where.pondId, msg };
    if (this.online) { this.stats.forwarded++; void this.forward(r); } else this.buffer.push(r);   // 3. buffer
  }
  private async flush(): Promise<void> {
    const pending = this.buffer; this.buffer = [];
    for (const r of pending) { this.stats.forwarded++; await this.forward(r); }
  }
}
