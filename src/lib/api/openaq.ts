import type { AQICategory } from "@/lib/types";

const OPENAQ_URL =
  "https://api.openaq.org/v3/parameters/2/latest";

type OpenAQResponse = {
  results?: Array<{
    datetime?: {
      utc?: string;
    };

    value?: number;

    coordinates?: {
      latitude?: number;
      longitude?: number;
    };

    locationsId?: number;
  }>;
};

export type OpenAQMarker = {
  id: string;
  lat: number;
  lon: number;
  pm25: number;
  aqi: number;
  category: AQICategory;
  measuredAt: string;
};

function category(
  value: number,
): AQICategory {
  if (value <= 50) {
    return "Good";
  }

  if (value <= 100) {
    return "Moderate";
  }

  if (value <= 150) {
    return "Unhealthy for Sensitive Groups";
  }

  if (value <= 200) {
    return "Unhealthy";
  }

  if (value <= 300) {
    return "Very Unhealthy";
  }

  if (value <= 500) {
    return "Hazardous";
  }

  return "500+";
}

function pm25ToUSaqi(
  concentration: number,
): number {
  const c =
    Math.max(
      0,
      Math.min(
        concentration,
        500,
      ),
    );

  const bands = [
    {
      cLow: 0,
      cHigh: 9.0,
      iLow: 0,
      iHigh: 50,
    },
    {
      cLow: 9.1,
      cHigh: 35.4,
      iLow: 51,
      iHigh: 100,
    },
    {
      cLow: 35.5,
      cHigh: 55.4,
      iLow: 101,
      iHigh: 150,
    },
    {
      cLow: 55.5,
      cHigh: 125.4,
      iLow: 151,
      iHigh: 200,
    },
    {
      cLow: 125.5,
      cHigh: 225.4,
      iLow: 201,
      iHigh: 300,
    },
    {
      cLow: 225.5,
      cHigh: 325.4,
      iLow: 301,
      iHigh: 500,
    },
  ];

  const band =
    bands.find(
      (item) =>
        c >=
          item.cLow &&
        c <=
          item.cHigh,
    ) ??
    bands[bands.length - 1];

  const aqi =
    ((band.iHigh -
      band.iLow) /
      (band.cHigh -
        band.cLow)) *
      (c -
        band.cLow) +
    band.iLow;

  return Math.round(
    aqi,
  );
}

export async function getOpenAQGlobalMarkers(): Promise<
  OpenAQMarker[]
> {
  const apiKey =
    process.env.OPENAQ_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OpenAQ is not configured.",
    );
  }

  const response =
    await fetch(
      `${OPENAQ_URL}?limit=1000`,
      {
        headers: {
          Accept:
            "application/json",
          "X-API-Key":
            apiKey,
        },
        next: {
          revalidate: 300,
        },
      },
    );

  if (!response.ok) {
    throw new Error(
      `OpenAQ HTTP ${response.status}`,
    );
  }

  const data =
    (await response.json()) as OpenAQResponse;

  const markers: OpenAQMarker[] =
    [];

  for (
    const item of
      data.results ??
      []
  ) {
    const lat =
      item.coordinates
        ?.latitude;

    const lon =
      item.coordinates
        ?.longitude;

    const pm25 =
      item.value;

    const measuredAt =
      item.datetime
        ?.utc;

    if (
      typeof lat !==
        "number" ||
      typeof lon !==
        "number" ||
      typeof pm25 !==
        "number" ||
      !measuredAt
    ) {
      continue;
    }

    const aqi =
      pm25ToUSaqi(
        pm25,
      );

    markers.push({
      id: `${item.locationsId ?? "station"}-${lat}-${lon}`,
      lat,
      lon,
      pm25,
      aqi,
      category:
        category(aqi),
      measuredAt,
    });
  }

  return markers;
}