import { fetchJson } from "./http";
import { GeocodeSchema } from "./schemas";

export async function geocode(query: string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const data = GeocodeSchema.parse(await fetchJson(url.toString(), 7000));
  return data.results ?? [];
}
