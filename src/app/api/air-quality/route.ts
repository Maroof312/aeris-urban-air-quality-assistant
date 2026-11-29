import { NextResponse } from "next/server";
import { z } from "zod";

import { getPrimaryAQI } from "@/lib/api/air-quality";
import { getOpenMeteoAQI } from "@/lib/api/open-meteo";
import {
  computeCpcb,
  cpcbCoUgM3ToMgM3,
} from "@/lib/aqi/cpcb";

const QuerySchema = z.object({
  lat: z.coerce
    .number()
    .min(-90)
    .max(90),

  lon: z.coerce
    .number()
    .min(-180)
    .max(180),

  locationName: z
    .string()
    .trim()
    .min(1)
    .max(100),

  standard: z
    .enum(["us-epa", "cpcb"])
    .default("us-epa"),
});

function jsonError(
  message: string,
  status: number,
) {
  return NextResponse.json(
    {
      error: message,
    },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const query = QuerySchema.parse(
      Object.fromEntries(
        url.searchParams.entries(),
      ),
    );

    /*
     * Open-Meteo is fetched for the 24–48h trend
     * and CPCB calculation.
     */
    const model =
      await getOpenMeteoAQI(
        query.lat,
        query.lon,
        query.locationName,
      );

    const trend = (
      model.hourlyTimes ?? []
    )
      .map((time, index) => ({
        time,
        aqi:
          model.hourlyUsAqi?.[
            index
          ] ?? null,
      }))
      .filter(
        (point) =>
          point.aqi !== null,
      )
      .slice(0, 48);

    /*
     * CPCB is calculated from the
     * Open-Meteo pollutant data.
     */
    if (
      query.standard === "cpcb"
    ) {
      const hourly =
        model.hourlyPollutants ??
        {};

      const co = (
        hourly.co ?? []
      ).map(
        cpcbCoUgM3ToMgM3,
      );

      const result =
        computeCpcb({
          pm10: hourly.pm10,
          pm2_5:
            hourly.pm2_5,
          no2: hourly.no2,
          so2: hourly.so2,
          o3: hourly.o3,
          nh3: hourly.nh3,
          co,
        });

      return NextResponse.json(
        {
          ...model,
          value:
            result.value,
          category:
            result.category,
          standard:
            "cpcb",
          trend,
          note:
            `CPCB is computed by AERIS from Open-Meteo hourly model data. ${
              result.reason ??
              ""
            }`,
        },
        {
          status: 200,
          headers: {
            "Cache-Control":
              "public, max-age=600",
          },
        },
      );
    }

    /*
     * US EPA:
     * Prefer the primary measured source
     * returned by getPrimaryAQI.
     *
     * getPrimaryAQI decides whether the
     * available measured station data
     * can be used or whether the model
     * should be used as fallback.
     */
    const primary =
      await getPrimaryAQI(
        query.lat,
        query.lon,
        query.locationName,
      );

    return NextResponse.json(
      {
        ...primary,
        trend,
      },
      {
        status: 200,
        headers: {
          "Cache-Control":
            "public, max-age=600",
        },
      },
    );
  } catch (error) {
    console.error(
      "air-quality route error",
      error instanceof Error
        ? error.name
        : "unknown",
    );

    if (
      error instanceof z.ZodError
    ) {
      return jsonError(
        "Invalid air-quality query",
        400,
      );
    }

    return jsonError(
      "Air quality data unavailable",
      502,
    );
  }
}