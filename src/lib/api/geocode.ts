import { z } from "zod";
import { fetchJson } from "./http";

const Result = z.object({
  id:z.number(), name:z.string(), latitude:z.number(), longitude:z.number(),
  country:z.string().optional(), admin1:z.string().optional(), timezone:z.string().optional()
});

export async function geocode(query:string) {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", query);
  url.searchParams.set("count","8");
  url.searchParams.set("language","en");
  url.searchParams.set("format","json");
  const data = await fetchJson<any>(url.toString(),7000);
  return z.array(Result).parse(data?.results ?? []).map(x=>x);
}
