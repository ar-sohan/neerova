import { Pond } from "../ponds/Pond";
import { WaterReading } from "../monitoring/WaterReading";
// Everything a planner or a safety rule needs to reason about tonight.
export interface PlanningContext { pond: Pond; reading: WaterReading; startHour: number; hours: number; now: Date; }
