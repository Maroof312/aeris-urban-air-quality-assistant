import { NextResponse } from "next/server";
import { OpenAqRowSchema, OpenAqSchema } from "@/lib/api/schemas";
import { estimateUsAqiFromPm25 } from "@/lib/aqi/pm25-estimate";
import { isStale } from "@/lib/aqi/staleness";

type Marker = {
  id: string;
  lat: number;
  lon: number;
  pm25: number;
  aqi: number;
  category: string;
  measuredAt: string;
  stale: boolean;
};

export async function GET() {
  try {
    const apiKey = process.env.OPENAQ_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error: "OpenAQ API key is not configured.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    /*
     * OpenAQ parameter ID 2 = PM2.5.
     *
     * This endpoint returns the latest
     * PM2.5 value for sensors across
     * the OpenAQ dataset.
     */
    const response = await fetch(
      "https://api.openaq.org/v3/parameters/2/latest?limit=1000",
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "X-API-Key": apiKey,
        },
        next: {
          revalidate: 600,
        },
      },
    );

    if (!response.ok) {
      console.error("OpenAQ map request failed:", response.status);

      if (response.status === 401) {
        return NextResponse.json(
          {
            error: "OpenAQ authentication failed. Check OPENAQ_API_KEY.",
          },
          {
            status: 502,
            headers: {
              "Cache-Control": "no-store",
            },
          },
        );
      }

      return NextResponse.json(
        {
          error: "OpenAQ station data is currently unavailable.",
        },
        {
          status: 502,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      console.error("OpenAQ returned non-JSON content");

      return NextResponse.json(
        {
          error: "OpenAQ returned an invalid response.",
        },
        {
          status: 502,
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    const data = OpenAqSchema.parse(await response.json());

    const markers: Marker[] = [];

    const seenLocations = new Set<number>();

    for (const row of data.results ?? []) {
      const parsed = OpenAqRowSchema.safeParse(row);
      if (!parsed.success) {
        continue;
      }

      const locationId = parsed.data.locationsId;
      const pm25 = parsed.data.value;
      const { latitude, longitude } = parsed.data.coordinates;
      const measuredAt = parsed.data.datetime.utc;

      if (seenLocations.has(locationId)) {
        continue;
      }

      seenLocations.add(locationId);

      const { aqi, category } = estimateUsAqiFromPm25(pm25);

      markers.push({
        id: String(locationId),

        lat: latitude,
        lon: longitude,

        pm25,

        aqi,

        category,

        measuredAt,

        stale: isStale(measuredAt),
      });
    }

    return NextResponse.json(
      {
        markers,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, max-age=600",
        },
      },
    );
  } catch (error) {
    console.error(
      "OpenAQ map route error:",
      error instanceof Error ? error.name : "unknown",
    );

    return NextResponse.json(
      {
        error: "OpenAQ station data is currently unavailable.",
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
