export type AQIStandard = "us-epa" | "cpcb";
export type AQISource = "open-meteo" | "waqi";
export type AQICategory =
  | "Good"
  | "Moderate"
  | "Unhealthy for Sensitive Groups"
  | "Unhealthy"
  | "Very Unhealthy"
  | "Hazardous"
  | "500+";
export type PollutantName =
  | "pm2_5"
  | "pm10"
  | "no2"
  | "so2"
  | "o3"
  | "co"
  | "nh3";
/* null marks a missing hour, so positions stay aligned with the clock. */
export type HourlySeries = Array<number | null>;
export type ForecastPoint = { time: string; usAqi: number | null };
export type PollutantReading = {
  value: number | null;
  unit: string;
  label: string;
  reported: boolean;
};
export type NormalizedAQI = {
  value: number | null;
  standard: AQIStandard;
  category: AQICategory | null;
  source: AQISource;
  measuredAt: string | null;
  fetchedAt: string;
  stale: boolean;
  locationName: string;
  lat: number;
  lon: number;
  pollutants: Record<PollutantName, PollutantReading>;
  stationName?: string;
  note?: string;
  /* Hourly values up to and including the current hour, oldest first. */
  recentPollutants?: Partial<Record<PollutantName, HourlySeries>>;
  /* Modelled US AQI from the current hour onwards, one entry per hour. */
  forecast?: ForecastPoint[];
};
export type WeatherData = {
  temperatureC: number | null;
  humidity: number | null;
  windKph: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  hourly: Array<{
    time: string;
    temperatureC: number | null;
    precipitationMm: number | null;
  }>;
  fetchedAt: string;
};
export type UserPreferences = {
  profile?: string;
  household?: string;
  commute?: string;
  sensitive?: string[];
};
export type ChatMessage = { role: "user" | "assistant"; content: string };
