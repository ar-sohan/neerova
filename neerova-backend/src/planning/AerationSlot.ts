// One hour of a night plan: how many of the pond's aerators run during that hour.
export interface AerationSlot { hour: number; aeratorsOn: number; }
export function nightSlots(startHour: number, hours: number, aeratorsOn = 0): AerationSlot[] {
  return Array.from({ length: hours }, (_, i) => ({ hour: (startHour + i) % 24, aeratorsOn }));
}
export function aeratorHours(slots: AerationSlot[]): number { return slots.reduce((s, x) => s + x.aeratorsOn, 0); }
