// IoT PUB/SUB (Week 10). An MQTT-style broker: hierarchical topics with '+' (one level) and '#'
// (rest of the topic) wildcards. Pond nodes, the edge box and the cloud never know each other — only
// topics. Production: Mosquitto on the edge box, bridged to AWS IoT Core.
export type QoS = 0 | 1 | 2;
export type MqttHandler = (topic: string, payload: unknown) => void;
export class TopicBroker {
  private readonly subs: { filter: string; handler: MqttHandler }[] = [];
  readonly published: { topic: string; qos: QoS }[] = [];
  subscribe(filter: string, handler: MqttHandler): void { this.subs.push({ filter, handler }); }
  publish(topic: string, payload: unknown, qos: QoS = 0): number {
    this.published.push({ topic, qos });
    let delivered = 0;
    for (const s of this.subs) if (TopicBroker.matches(s.filter, topic)) { s.handler(topic, payload); delivered++; }
    return delivered;
  }
  static matches(filter: string, topic: string): boolean {
    const f = filter.split("/"), t = topic.split("/");
    for (let i = 0; i < f.length; i++) {
      if (f[i] === "#") return true;
      if (f[i] === "+") { if (t[i] === undefined) return false; continue; }
      if (f[i] !== t[i]) return false;
    }
    return f.length === t.length;
  }
}
