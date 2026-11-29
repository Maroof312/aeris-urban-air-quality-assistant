import { fetchJson } from "./http";
import { usEpaCategory } from "@/lib/aqi/us-epa";
import { isStale } from "@/lib/aqi/staleness";
import { OpenMeteoAirSchema, OpenMeteoWeatherSchema } from "./schemas";
import type {
  ForecastPoint,
  HourlySeries,
  NormalizedAQI,
  PollutantName,
  WeatherData,
} from "@/lib/types";

const AQI_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const currentKey = {
  pm2_5: "pm2_5",
  pm10: "pm10",
  no2: "nitrogen_dioxide",
  so2: "sulphur_dioxide",
  o3: "ozone",
  co: "carbon_monoxide",
  nh3: "ammonia",
} as const satisfies Record<PollutantName, string>;
/* 24 past hours plus the current hour give a full trailing 24-hour window. */
const PAST_HOURS = "24";
const FORECAST_HOURS = "48";

/**
 * With timezone=auto Open-Meteo returns times in the LOCATION's local time with
 * no offset (for example "2026-11-29T14:00"). Parsing that as UTC made the
 * staleness check wrong by the location's UTC offset: Delhi data looked like it
 * was from the future (never stale) and New York data looked hours old (always
 * stale). Convert to a real UTC instant before checking staleness.
 */
function localTimeToUtcIso(
  local: string,
  offsetSeconds: number | undefined,
): string {
  if (offsetSeconds === undefined) return local;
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
    past_hours: PAST_HOURS,
    forecast_hours: FORECAST_HOURS,
    timezone: "auto",
  });
  const data = OpenMeteoAirSchema.parse(
    await fetchJson(`${AQI_URL}?${params}`, 7000),
  );
  const fetchedAt = new Date().toISOString();
  const measuredAt = data.current.time;
  const pollutant = (key: PollutantName, unit: string, label: string) => {
    const upstream = currentKey[key];
    const raw = data.current[upstream];
    return {
      value: typeof raw === "number" ? raw : null,
      unit,
      label,
      reported: typeof raw === "number",
    };
  };
  const value =
    typeof data.current.us_aqi === "number"
      ? Math.round(data.current.us_aqi)
      : null;

  /*
   * Split the hourly arrays by timestamp, not by position or by dropping nulls.
   * All times share the "YYYY-MM-DDTHH" local format, so they compare as text.
   */
  const currentHour = measuredAt.slice(0, 13);
  const hours = data.hourly.time.map((time) => time.slice(0, 13));
  const recentPollutants: Partial<Record<PollutantName, HourlySeries>> = {};
  for (const key of Object.keys(currentKey) as PollutantName[]) {
    const values = data.hourly[currentKey[key]];
    if (!values) continue;
    recentPollutants[key] = hours.flatMap((hour, index) =>
      hour <= currentHour ? [values[index] ?? null] : [],
    );
  }
  const forecast: ForecastPoint[] = data.hourly.time
    .flatMap((time, index) => {
      if (hours[index] < currentHour) return [];
      const aqi = data.hourly.us_aqi?.[index];
      return [
        { time, usAqi: typeof aqi === "number" ? Math.round(aqi) : null },
      ];
    })
    .slice(0, Number(FORECAST_HOURS));

  return {
    value,
    standard: "us-epa",
    category: value == null ? null : usEpaCategory(value),
    source: "open-meteo",
    measuredAt,
    fetchedAt,
    stale: isStale(localTimeToUtcIso(measuredAt, data.utc_offset_seconds)),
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
    recentPollutants,
    forecast,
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
  const d = OpenMeteoWeatherSchema.parse(
    await fetchJson(`${WEATHER_URL}?${params}`, 7000),
  );
  const hourly = d.hourly.time.map((time, i) => ({
    time,
    temperatureC: d.hourly.temperature_2m[i] ?? null,
    precipitationMm: d.hourly.precipitation[i] ?? null,
  }));
  return {
    temperatureC: d.current.temperature_2m ?? null,
    humidity: d.current.relative_humidity_2m ?? null,
    windKph: d.current.wind_speed_10m ?? null,
    precipitationMm: d.current.precipitation ?? null,
    weatherCode: d.current.weather_code ?? null,
    hourly,
    fetchedAt: new Date().toISOString(),
  };
}
