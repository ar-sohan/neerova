// Tonight's weather for a farm (OpenWeatherMap in production). Overcast days mean weak photosynthesis,
// so ponds start the night with less oxygen reserve and the risk of a dawn crash is higher.
export interface NightWeather { farmId: string; nightAirTempC: number; overcast: boolean; source: string; }
export interface WeatherPort { tonight(farmId: string): Promise<NightWeather>; }
