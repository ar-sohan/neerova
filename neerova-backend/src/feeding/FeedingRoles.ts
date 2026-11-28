// ISP (owner: Anurag Sarkar). Three small role interfaces instead of one fat "FeedingSystem".
// An auto-feeder only DISPENSES; the planner only SCHEDULES; the dashboard only REPORTS.
// No class is forced to implement methods it cannot honour.
export interface FeedRation { pondId: string; totalKg: number; sessions: number; reason: string; }
export interface FeedScheduler { planDailyRation(pondId: string): FeedRation; }
export interface FeedDispenser { dispense(pondId: string, kg: number): void; }
export interface FeedReporter { totalDispensedKg(pondId: string): number; }
