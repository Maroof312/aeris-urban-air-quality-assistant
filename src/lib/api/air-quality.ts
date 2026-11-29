import { getOpenMeteoAQI } from "./open-meteo";
import { getWaqiAQI } from "./waqi";
import type { NormalizedAQI } from "@/lib/types";

export async function getPrimaryAQI(
  lat: number,
  lon: number,
  locationName: string,
): Promise<NormalizedAQI> {
  try {
    const waqi = await getWaqiAQI(lat, lon, locationName);
    if (waqi) return waqi;
  } catch (error) {
    console.error(
      "air-quality waqi upstream error",
      error instanceof Error ? error.name : "unknown",
    );
  }
  return getOpenMeteoAQI(lat, lon, locationName);
}
