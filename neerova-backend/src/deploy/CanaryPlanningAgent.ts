import { AerationSlot } from "../planning/AerationSlot";
import { PlanningAgent } from "../planning/PlanningAgent";
import { PlanningContext } from "../planning/PlanningContext";
import { CanaryRouter, Track } from "./CanaryRouter";
// Routes each pond's planning request to the stable or canary planner (same PlanningAgent interface —
// the use case never knows a release is in progress). The verdict is fed back via observe().
export class CanaryPlanningAgent implements PlanningAgent {
  lastTrack: Track = "stable";
  constructor(private readonly stable: PlanningAgent, private readonly canary: PlanningAgent, readonly router: CanaryRouter) {}
  get name(): string { return this.lastTrack === "canary" ? `${this.canary.name} [canary]` : this.stable.name; }
  async propose(ctx: PlanningContext): Promise<AerationSlot[]> {
    this.lastTrack = this.router.trackFor(ctx.pond.id);
    return (this.lastTrack === "canary" ? this.canary : this.stable).propose(ctx);
  }
}
