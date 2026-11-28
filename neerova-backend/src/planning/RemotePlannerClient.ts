import { AerationSlot } from "./AerationSlot";
import { PlanningContext } from "./PlanningContext";
import { PlanningAgent } from "./PlanningAgent";
import { ControlStrategy } from "./ControlStrategy";
// Stand-in for the CLOUD planning service (hosted LLM + weather in production). It answers over a
// network that can fail or hang; `setAvailable(false)` simulates an outage for demos and tests.
export class RemotePlannerClient implements PlanningAgent {
  readonly name = "cloud-planner";
  private available = true;
  calls = 0;
  constructor(private readonly strategy: ControlStrategy, private readonly latencyMs = 0) {}
  setAvailable(up: boolean): void { this.available = up; }
  async propose(ctx: PlanningContext): Promise<AerationSlot[]> {
    this.calls++;
    if (this.latencyMs) await new Promise((r) => setTimeout(r, this.latencyMs));
    if (!this.available) throw new Error("cloud planner unreachable");
    return this.strategy.plan(ctx);
  }
}
