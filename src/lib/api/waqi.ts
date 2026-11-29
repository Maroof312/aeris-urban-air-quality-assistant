import { fetchJson } from "./http";
import { isStale } from "@/lib/aqi/staleness";
import { usEpaCategory } from "@/lib/aqi/us-epa";
import type { NormalizedAQI } from "@/lib/types";

export async function getWaqiAQI(lat:number, lon:number, locationName:string): Promise<NormalizedAQI | null> {
  const token = process.env.WAQI_API_TOKEN;
  if (!token) return null;
  const url = `https://api.waqi.info/feed/geo:${lat};${lon}/?token=${encodeURIComponent(token)}`;
  const d = await fetchJson<any>(url,7000);
  if (d?.status !== "ok" || !d?.data) return null;
  const measuredAt = d.data?.time?.iso ?? null;
  const value = typeof d.data?.aqi === "number" ? Math.round(d.data.aqi) : null;
  const iaqi = d.data?.iaqi ?? {};
  const p = (key:string,label:string,unit="µg/m³") => ({
    value: typeof iaqi[key]?.v === "number" ? iaqi[key].v : null, unit, label,
    reported: typeof iaqi[key]?.v === "number"
  });
  return {
    value, standard:"us-epa", category:value == null ? null : usEpaCategory(value),
    source:"waqi", measuredAt, fetchedAt:new Date().toISOString(), stale:isStale(measuredAt),
    locationName, lat, lon,
    pollutants:{
      pm2_5:p("pm25","PM2.5"), pm10:p("pm10","PM10"), no2:p("no2","NO₂"),
      so2:p("so2","SO₂"), o3:p("o3","O₃"), co:p("co","CO"), nh3:{value:null,unit:"µg/m³",label:"NH₃",reported:false}
    },
    stationName:d.data?.city?.name,
    note:"Measured station data. Air quality data by the World Air Quality Index Project (waqi.info). AQI scale: TODO-VERIFY against current WAQI documentation before submission."
  };
}
