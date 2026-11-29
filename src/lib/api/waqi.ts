import { fetchJson } from "./http";
import { isStale } from "@/lib/aqi/staleness";
import { usEpaCategory } from "@/lib/aqi/us-epa";
import { WaqiSchema } from "./schemas";
import type { NormalizedAQI } from "@/lib/types";

const WAQI_UNIT = "AQI sub-index";

export async function getWaqiAQI(
  lat: number,
  lon: number,
  locationName: string,
): Promise<NormalizedAQI | null> {
  const token = process.env.WAQI_API_TOKEN;
  if (!token) return null;
  const url = `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${encodeURIComponent(token)}`;
  const parsed = WaqiSchema.safeParse(await fetchJson(url, 7000));
  if (!parsed.success) return null;
  const { data } = parsed.data;
  const value = typeof data.aqi === "number" ? Math.round(data.aqi) : null;
  /* Without an overall value there is nothing to show: fall back to the model. */
  if (value === null) return null;
  const measuredAt = data.time?.iso ?? null;

  /*
   * WAQI's per-pollutant "v" values are individual AQI sub-indices on the same
   * scale as the overall AQI, not concentrations. They must never be shown as
   * ug/m3 or fed into a concentration-based calculation.
   */
  const p = (key: keyof NonNullable<typeof data.iaqi>, label: string) => {
    const index = data.iaqi?.[key]?.v;
    return {
      value: index ?? null,
      unit: WAQI_UNIT,
      label,
      reported: index !== undefined,
    };
  };
  return {
    value,
    standard: "us-epa",
    category: usEpaCategory(value),
    source: "waqi",
    measuredAt,
    fetchedAt: new Date().toISOString(),
    stale: isStale(measuredAt),
    locationName,
    lat,
    lon,
    pollutants: {
      pm2_5: p("pm25", "PM2.5"),
      pm10: p("pm10", "PM10"),
      no2: p("no2", "NO₂"),
      so2: p("so2", "SO₂"),
      o3: p("o3", "O₃"),
      co: p("co", "CO"),
      nh3: { value: null, unit: WAQI_UNIT, label: "NH₃", reported: false },
    },
    stationName: data.city?.name,
    note: "Measured station data. Air quality data by the World Air Quality Index Project (waqi.info). Pollutant figures are AQI sub-indices, not concentrations.",
  };
}
