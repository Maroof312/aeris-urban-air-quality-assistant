import { fetchJson } from "./http";
import { usEpaCategory } from "@/lib/aqi/us-epa";
import { isStale } from "@/lib/aqi/staleness";
import type { NormalizedAQI, PollutantName, WeatherData } from "@/lib/types";

const AQI_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const currentKey: Record<PollutantName, string> = {
  pm2_5: "pm2_5",
  pm10: "pm10",
  no2: "nitrogen_dioxide",
  so2: "sulphur_dioxide",
  o3: "ozone",
  co: "carbon_monoxide",
  nh3: "ammonia",
};
function pick<T>(v: T[] | undefined, index: number): T | null {
  return Array.isArray(v) && v[index] !== undefined ? v[index] : null;
}

/**
 * With timezone=auto Open-Meteo returns times in the LOCATION's local time with
 * no offset (for example "2026-11-29T14:00"). Parsing that as UTC made the
 * staleness check wrong by the location's UTC offset: Delhi data looked like it
 * was from the future (never stale) and New York data looked hours old (always
 * stale). Convert to a real UTC instant before checking staleness.
 */
function localTimeToUtcIso(local: unknown, offsetSeconds: unknown): string | null {
  if (typeof local !== "string" || !local) return null;
  if (typeof offsetSeconds !== "number") return local;
  const asIfUtc = Date.parse(`${local}Z`);
  if (!Number.isFinite(asIfUtc)) return local;
  return new Date(asIfUtc - offsetSeconds * 1000).toISOString();
}

export async function getOpenMeteoAQI(
  lat: number,
  lon: number,
  locationName: string,
): Promise<NormalizedAQI> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,ammonia",
    hourly:
      "us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,ammonia",
    forecast_hours: "48",
    timezone: "auto",
  });
  const data = await fetchJson<any>(`${AQI_URL}?${params}`, 7000);
  const fetchedAt = new Date().toISOString();
  const measuredAt = data?.current?.time ?? null;
  const pollutant = (key: PollutantName, unit: string, label: string) => {
    const upstream = currentKey[key];
    const raw = data?.current?.[upstream];
    return {
      value: typeof raw === "number" ? raw : null,
      unit,
      label,
      reported: typeof raw === "number",
    };
  };
  const value =
    typeof data?.current?.us_aqi === "number"
      ? Math.round(data.current.us_aqi)
      : null;
  const hourlyPollutants: Partial<Record<PollutantName, number[]>> = {};
  for (const key of Object.keys(currentKey) as PollutantName[]) {
    const arr = data?.hourly?.[currentKey[key]];
    if (Array.isArray(arr))
      hourlyPollutants[key] = arr.filter((x: any) => typeof x === "number");
  }
  const hourlyUsAqi = Array.isArray(data?.hourly?.us_aqi)
    ? data.hourly.us_aqi
        .map((x: any) => (typeof x === "number" ? Math.round(x) : null))
        .filter((x: any) => x !== null)
    : [];
  return {
    value,
    standard: "us-epa",
    category: value == null ? null : usEpaCategory(value),
    source: "open-meteo",
    measuredAt,
    fetchedAt,
    stale: isStale(localTimeToUtcIso(measuredAt, data?.utc_offset_seconds)),
    locationName,
    lat,
    lon,
    pollutants: {
      pm2_5: pollutant("pm2_5", "µg/m³", "PM2.5"),
      pm10: pollutant("pm10", "µg/m³", "PM10"),
      no2: pollutant("no2", "µg/m³", "NO₂"),
      so2: pollutant("so2", "µg/m³", "SO₂"),
      o3: pollutant("o3", "µg/m³", "O₃"),
      co: pollutant("co", "µg/m³", "CO"),
      nh3: pollutant("nh3", "µg/m³", "NH₃"),
    },
    hourlyPollutants,
    hourlyTimes: Array.isArray(data?.hourly?.time) ? data.hourly.time : [],
    hourlyUsAqi,
    note: "Modelled estimate. Weather and air data by Open-Meteo.com (CC BY 4.0).",
  };
}

export async function getOpenMeteoWeather(
  lat: number,
  lon: number,
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code",
    hourly: "temperature_2m,precipitation",
    forecast_days: "2",
    timezone: "auto",
  });
  const d = await fetchJson<any>(`${WEATHER_URL}?${params}`, 7000);
  const hourly = (d?.hourly?.time ?? []).map((time: string, i: number) => ({
    time,
    temperatureC: pick(d.hourly.temperature_2m, i),
    precipitationMm: pick(d.hourly.precipitation, i),
  }));
  return {
    temperatureC: d?.current?.temperature_2m ?? null,
    humidity: d?.current?.relative_humidity_2m ?? null,
    windKph: d?.current?.wind_speed_10m ?? null,
    precipitationMm: d?.current?.precipitation ?? null,
    weatherCode: d?.current?.weather_code ?? null,
    hourly,
    fetchedAt: new Date().toISOString(),
  };
}
