import { NextResponse } from "next/server";
import { z } from "zod";
import { getOpenMeteoWeather } from "@/lib/api/open-meteo";
const Q = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});
export async function GET(req: Request) {
  try {
    const q = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
    return NextResponse.json(await getOpenMeteoWeather(q.lat, q.lon), {
      headers: { "Cache-Control": "public, max-age=1200" },
    });
  } catch (e) {
    console.error(
      "weather route error",
      e instanceof Error ? e.name : "unknown",
    );
    return NextResponse.json(
      { error: "Weather data unavailable" },
      { status: 502 },
    );
  }
}
