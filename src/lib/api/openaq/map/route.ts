import { NextResponse } from "next/server";
import {
  getOpenAQGlobalMarkers,
} from "@/lib/api/openaq";

export async function GET() {
  try {
    const markers =
      await getOpenAQGlobalMarkers();

    return NextResponse.json(
      {
        source:
          "OpenAQ",
        standard:
          "US EPA AQI estimated from measured PM2.5",
        markers,
        fetchedAt:
          new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control":
            "public, s-maxage=300, stale-while-revalidate=600",
        },
      },
    );
  } catch (error) {
    console.error(
      "openaq map error",
      error instanceof Error
        ? error.name
        : "unknown",
    );

    return NextResponse.json(
      {
        error:
          "Worldwide station data is currently unavailable.",
      },
      {
        status: 503,
      },
    );
  }
}