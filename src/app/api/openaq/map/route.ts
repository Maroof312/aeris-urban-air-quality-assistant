import { NextResponse } from "next/server";

type OpenAQLatestResult = {
  locationsId?: number;
  sensorsId?: number;
  value?: number;
  datetime?: {
    utc?: string;
  };
  coordinates?: {
    latitude?: number;
    longitude?: number;
  };
};

type OpenAQResponse = {
  results?: OpenAQLatestResult[];
};

type Marker = {
  id: string;
  lat: number;
  lon: number;
  pm25: number;
  aqi: number;
  category: string;
  measuredAt: string;
};

function calculatePm25Aqi(
  pm25: number,
): {
  aqi: number;
  category: string;
} {
  /*
   * US EPA PM2.5 AQI breakpoints.
   *
   * Concentration is truncated to
   * one decimal place before interpolation.
   */
  const concentration =
    Math.floor(pm25 * 10) / 10;

  const breakpoints = [
    {
      cLow: 0,
      cHigh: 9.0,
      aqiLow: 0,
      aqiHigh: 50,
      category: "Good",
    },
    {
      cLow: 9.1,
      cHigh: 35.4,
      aqiLow: 51,
      aqiHigh: 100,
      category: "Moderate",
    },
    {
      cLow: 35.5,
      cHigh: 55.4,
      aqiLow: 101,
      aqiHigh: 150,
      category:
        "Unhealthy for Sensitive Groups",
    },
    {
      cLow: 55.5,
      cHigh: 125.4,
      aqiLow: 151,
      aqiHigh: 200,
      category: "Unhealthy",
    },
    {
      cLow: 125.5,
      cHigh: 225.4,
      aqiLow: 201,
      aqiHigh: 300,
      category: "Very Unhealthy",
    },
    {
      cLow: 225.5,
      cHigh: 325.4,
      aqiLow: 301,
      aqiHigh: 500,
      category: "Hazardous",
    },
  ];

  if (concentration <= 0) {
    return {
      aqi: 0,
      category: "Good",
    };
  }

  for (const breakpoint of breakpoints) {
    if (
      concentration >= breakpoint.cLow &&
      concentration <= breakpoint.cHigh
    ) {
      const aqi = Math.round(
        ((breakpoint.aqiHigh -
          breakpoint.aqiLow) /
          (breakpoint.cHigh -
            breakpoint.cLow)) *
          (concentration -
            breakpoint.cLow) +
          breakpoint.aqiLow,
      );

      return {
        aqi,
        category:
          breakpoint.category,
      };
    }
  }

  return {
    aqi: 500,
    category: "Hazardous",
  };
}

function isValidResult(
  result: OpenAQLatestResult,
): boolean {
  return (
    typeof result.locationsId ===
      "number" &&
    typeof result.value ===
      "number" &&
    Number.isFinite(
      result.value,
    ) &&
    result.value >= 0 &&
    typeof result.coordinates
      ?.latitude ===
      "number" &&
    typeof result.coordinates
      ?.longitude ===
      "number" &&
    typeof result.datetime
      ?.utc ===
      "string"
  );
}

export async function GET() {
  try {
    const apiKey =
      process.env.OPENAQ_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "OpenAQ API key is not configured.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control":
              "no-store",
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
    const response =
      await fetch(
        "https://api.openaq.org/v3/parameters/2/latest?limit=1000",
        {
          method: "GET",
          headers: {
            Accept:
              "application/json",
            "X-API-Key":
              apiKey,
          },
          next: {
            revalidate: 600,
          },
        },
      );

    if (!response.ok) {
      console.error(
        "OpenAQ map request failed:",
        response.status,
      );

      if (
        response.status === 401
      ) {
        return NextResponse.json(
          {
            error:
              "OpenAQ authentication failed. Check OPENAQ_API_KEY.",
          },
          {
            status: 502,
            headers: {
              "Cache-Control":
                "no-store",
            },
          },
        );
      }

      return NextResponse.json(
        {
          error:
            "OpenAQ station data is currently unavailable.",
        },
        {
          status: 502,
          headers: {
            "Cache-Control":
              "no-store",
          },
        },
      );
    }

    const contentType =
      response.headers.get(
        "content-type",
      ) ?? "";

    if (
      !contentType.includes(
        "application/json",
      )
    ) {
      console.error(
        "OpenAQ returned non-JSON content",
      );

      return NextResponse.json(
        {
          error:
            "OpenAQ returned an invalid response.",
        },
        {
          status: 502,
          headers: {
            "Cache-Control":
              "no-store",
          },
        },
      );
    }

    const data =
      (await response.json()) as OpenAQResponse;

    const markers: Marker[] =
      [];

    const seenLocations =
      new Set<number>();

    for (
      const result of
        data.results ?? []
    ) {
      if (
        !isValidResult(
          result,
        )
      ) {
        continue;
      }

      /*
       * At this point the runtime
       * validation guarantees these
       * values exist, but TypeScript
       * still sees the original
       * properties as optional.
       *
       * Copy them into explicitly
       * narrowed local variables.
       */
      const locationId =
        result.locationsId;

      const pm25 =
        result.value;

      const latitude =
        result.coordinates
          ?.latitude;

      const longitude =
        result.coordinates
          ?.longitude;

      const measuredAt =
        result.datetime
          ?.utc;

      if (
        locationId === undefined ||
        pm25 === undefined ||
        latitude === undefined ||
        longitude === undefined ||
        measuredAt === undefined
      ) {
        continue;
      }

      if (
        seenLocations.has(
          locationId,
        )
      ) {
        continue;
      }

      seenLocations.add(
        locationId,
      );

      const {
        aqi,
        category,
      } =
        calculatePm25Aqi(
          pm25,
        );

      markers.push({
        id: String(
          locationId,
        ),

        lat: latitude,
        lon: longitude,

        pm25,

        aqi,

        category,

        measuredAt,
      });
    }

    return NextResponse.json(
      {
        markers,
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
      "OpenAQ map route error:",
      error instanceof
        Error
        ? error.name
        : "unknown",
    );

    return NextResponse.json(
      {
        error:
          "OpenAQ station data is currently unavailable.",
      },
      {
        status: 502,
        headers: {
          "Cache-Control":
            "no-store",
        },
      },
    );
  }
}