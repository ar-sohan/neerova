import { TopicBroker } from "./TopicBroker";
import { CommandMsg, StateMsg, TelemetryMsg, topic } from "./MqttTopics";
// ESP32 POND NODE simulator (Week 10). Publishes telemetry and obeys commands — and has a REFLEX,
// the last fallback tier (cloud -> edge -> pond node) that needs no network at all:
//   * DO below the reflex threshold -> switch every aerator on immediately
//   * probe dead (no DO value)      -> run aerators on a fixed night timer
// Commands are de-duplicated by commandId (QoS 1/2 may redeliver).
export class PondNode {
  aeratorsOn = 0;
  private readonly seen = new Set<string>();
  constructor(private readonly broker: TopicBroker, readonly farmId: string, readonly pondId: string, private readonly aerators: number, private readonly reflexDoMgL = 2.5) {
    broker.subscribe(topic.cmd(farmId, pondId), (_t, p) => this.onCommand(p as CommandMsg));
  }
  sample(doMgL: number | null, tempC: number, ph: number, ts = Date.now(), hour = new Date(ts).getHours()): void {
    const msg: TelemetryMsg = { sensorId: `node-${this.pondId}`, doMgL, tempC, ph, ts };
    this.broker.publish(topic.telemetry(this.farmId, this.pondId), msg, 0);
    if (doMgL === null) { this.set(hour >= 22 || hour < 6 ? this.aerators : 0, "timer"); return; }
    if (doMgL < this.reflexDoMgL && this.aeratorsOn < this.aerators) this.set(this.aerators, "reflex");
  }
  private onCommand(c: CommandMsg): void {
    if (this.seen.has(c.commandId)) return; // idempotent consumer
    this.seen.add(c.commandId);
    this.set(Math.max(0, Math.min(this.aerators, c.aeratorsOn)), "command", c.commandId);
  }
  private set(n: number, source: StateMsg["source"], commandId?: string): void {
    this.aeratorsOn = n;
    this.broker.publish(topic.state(this.farmId, this.pondId), { aeratorsOn: n, source, commandId } as StateMsg, 1);
  }
}
