// LOAD BALANCING (Week 8) — Strategy (W5) applied to routing. Only healthy instances are eligible.
//   Round robin       -> short REST requests (plans, readings)
//   Least connections -> long-lived MQTT/WebSocket streams from edge boxes
export interface Backend { id: string; healthy: boolean; activeConnections: number; }
export interface LoadBalancer { readonly name: string; pick(backends: Backend[]): Backend | null; }
export class RoundRobinBalancer implements LoadBalancer {
  readonly name = "round-robin";
  private i = 0;
  pick(backends: Backend[]): Backend | null {
    const healthy = backends.filter((b) => b.healthy);
    return healthy.length ? healthy[this.i++ % healthy.length] : null;
  }
}
export class LeastConnectionsBalancer implements LoadBalancer {
  readonly name = "least-connections";
  pick(backends: Backend[]): Backend | null {
    const healthy = backends.filter((b) => b.healthy);
    return healthy.length ? healthy.reduce((best, b) => (b.activeConnections < best.activeConnections ? b : best)) : null;
  }
}
