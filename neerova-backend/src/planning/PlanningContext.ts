import { Pond } from "../ponds/Pond";
import { WaterReading } from "../monitoring/WaterReading";
import { NightWeather } from "../weather/WeatherPort";
// Everything a planner or a safety rule needs to reason about tonight.
// Week 9: tonight's weather (cached OpenWeatherMap) is optional context for planners and rules.
export interface PlanningContext { pond: Pond; reading: WaterReading; startHour: number; hours: number; now: Date; weather?: NightWeather; }
