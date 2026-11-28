import { AerationSlot } from "../planning/AerationSlot";
// The cloud's view of a farm's Raspberry Pi edge box. The edge box stores tonight's schedule and runs
// it locally, so aeration continues even if the internet drops (edge-first authority, ADR-008).
export interface EdgeGateway {
  pushSchedule(pondId: string, planId: string, slots: AerationSlot[]): Promise<void>;
  clearSchedule(pondId: string, planId: string): Promise<void>;
}
export class SimulatedEdgeGateway implements EdgeGateway {
  private readonly schedules = new Map<string, { planId: string; slots: AerationSlot[] }>();
  private online = true;
  setOnline(up: boolean): void { this.online = up; }
  async pushSchedule(pondId: string, planId: string, slots: AerationSlot[]): Promise<void> {
    if (!this.online) throw new Error(`edge box for ${pondId} is offline`);
    this.schedules.set(pondId, { planId, slots: slots.map((s) => ({ ...s })) });
  }
  async clearSchedule(pondId: string, planId: string): Promise<void> {
    if (this.schedules.get(pondId)?.planId === planId) this.schedules.delete(pondId);
  }
  scheduleFor(pondId: string): { planId: string; slots: AerationSlot[] } | undefined { return this.schedules.get(pondId); }
}
