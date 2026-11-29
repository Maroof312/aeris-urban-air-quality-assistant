"use client";

import { useState } from "react";

import {
  MapPinned,
  Radio,
} from "lucide-react";

import {
  LocationSearch,
} from "@/components/location-search";

import {
  Pollutants,
} from "@/components/pollutants";

import {
  WorldAQIMap,
} from "@/components/world-aqi-map";

import type {
  NormalizedAQI,
} from "@/lib/types";

export default function ExplorePage() {
  const [
    places,
    setPlaces,
  ] =
    useState<any[]>(
      [],
    );

  const [
    data,
    setData,
  ] =
    useState<
      (NormalizedAQI | null)[]
    >([]);

  async function addLocation(
  location: any,
) {
  if (
    places.some(
      (place) =>
        place.id ===
        location.id,
    )
  ) {
    return;
  }

  if (
    places.length >= 3
  ) {
    return;
  }

  setPlaces(
    (current) => [
      ...current,
      location,
    ],
  );

  try {
    const response =
      await fetch(
        `/api/air-quality?lat=${location.latitude}&lon=${location.longitude}&locationName=${encodeURIComponent(location.name)}`,
      );

    if (!response.ok) {
      throw new Error(
        `Air-quality API returned ${response.status}`,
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
      throw new Error(
        "Air-quality API returned a non-JSON response",
      );
    }

    const result =
      await response.json();

    setData(
      (current) => [
        ...current,
        result,
      ],
    );
  } catch (error) {
    console.error(
      "Explore AQI request failed:",
      error instanceof Error
        ? error.message
        : "unknown error",
    );

    setData(
      (current) => [
        ...current,
        null,
      ],
    );
  }
}

  return (
    <div className="content">
      <div className="section-head">
        <div>
          <div className="label">
            EXPLORE AQI
          </div>

          <h1 className="text-2xl font-bold mt-1">
            Worldwide live air quality
          </h1>

          <p className="muted mt-2 max-w-2xl">
            Explore real monitoring
            stations from OpenAQ.
            Marker AQI is estimated by
            AERIS from the station&apos;s
            latest PM2.5 reading using
            the US EPA PM2.5 AQI scale.
          </p>
        </div>
      </div>

      <section className="card map-card mt-5">
        <WorldAQIMap />

        <div className="map-attribution">
          <Radio
            size={13}
          />

          <span>
            Live station data:
            OpenAQ · Map:
            OpenStreetMap
          </span>
        </div>
      </section>

      <section className="card p-5 mt-5">
        <div className="flex items-center gap-2">
          <MapPinned
            size={18}
          />

          <div>
            <div className="label">
              COMPARE LOCATIONS
            </div>

            <h2 className="text-lg font-semibold mt-1">
              Compare up to three places
            </h2>
          </div>
        </div>

        <div className="mt-4">
          <LocationSearch
            onSelect={
              addLocation
            }
          />
        </div>
      </section>

      <div className="grid md:grid-cols-3 gap-3 mt-4">
        {data.map(
          (
            item,
            index,
          ) => (
            <div
              className="card p-4"
              key={
                places[index]
                  ?.id ??
                index
              }
            >
              <div className="font-semibold">
                {
                  places[index]
                    ?.name
                }
              </div>

              <div className="text-4xl font-bold value mt-2">
                {item?.value ??
                  "—"}
              </div>

              <div className="pill mt-2">
                {
                  item?.category ??
                  "Not reported"
                }
              </div>

              <div className="text-xs muted mt-2">
                {item?.source ===
                "open-meteo"
                  ? "Open-Meteo model"
                  : "OpenAQ station"}
                {" · "}
                {item?.stale
                  ? "Stale"
                  : "Freshness checked"}
              </div>

              {item && (
                <div className="mt-3">
                  <Pollutants
                    data={
                      item.pollutants
                    }
                  />
                </div>
              )}
            </div>
          ),
        )}
      </div>
    </div>
  );
}