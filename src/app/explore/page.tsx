"use client";

import { useState } from "react";

import { MapPinned, Radio } from "lucide-react";

import {
  LocationSearch,
  type LocationOption,
} from "@/components/location-search";

import { Pollutants } from "@/components/pollutants";

import { WorldAQIMap } from "@/components/world-aqi-map";

import type { NormalizedAQI } from "@/lib/types";

type Comparison = {
  place: LocationOption;
  data: NormalizedAQI | null;
  loading: boolean;
};

const MAX_PLACES = 3;

export default function ExplorePage() {
  const [entries, setEntries] = useState<Comparison[]>([]);

  function finish(id: number, data: NormalizedAQI | null) {
    setEntries((current) =>
      current.map((entry) =>
        entry.place.id === id ? { ...entry, data, loading: false } : entry,
      ),
    );
  }

  function remove(id: number) {
    setEntries((current) => current.filter((entry) => entry.place.id !== id));
  }

  async function addLocation(location: LocationOption) {
    if (
      entries.length >= MAX_PLACES ||
      entries.some((entry) => entry.place.id === location.id)
    ) {
      return;
    }

    setEntries((current) => [
      ...current,
      { place: location, data: null, loading: true },
    ]);

    try {
      const query = new URLSearchParams({
        lat: String(location.latitude),
        lon: String(location.longitude),
        locationName: location.name,
      });
      const response = await fetch(`/api/air-quality?${query}`);
      if (!response.ok) {
        throw new Error(`Air-quality API returned ${response.status}`);
      }
      finish(location.id, await response.json());
    } catch (error) {
      console.error(
        "Explore AQI request failed:",
        error instanceof Error ? error.message : "unknown error",
      );
      finish(location.id, null);
    }
  }

  return (
    <div className="content">
      <div className="section-head">
        <div>
          <div className="label">EXPLORE AQI</div>

          <h1 className="text-2xl font-bold mt-1">
            Worldwide live air quality
          </h1>

          <p className="muted mt-2 max-w-2xl">
            Explore real monitoring stations from OpenAQ. Marker AQI is
            estimated by AERIS from the station&apos;s latest PM2.5 reading
            using the US EPA PM2.5 AQI scale.
          </p>
        </div>
      </div>

      <section className="card map-card mt-5">
        <WorldAQIMap />

        <div className="map-attribution">
          <Radio size={13} />

          <span>Live station data: OpenAQ · Map: OpenStreetMap</span>
        </div>
      </section>

      <section className="card p-5 mt-5">
        <div className="flex items-center gap-2">
          <MapPinned size={18} />

          <div>
            <div className="label">COMPARE LOCATIONS</div>

            <h2 className="text-lg font-semibold mt-1">
              Compare up to three places
            </h2>
          </div>
        </div>

        <div className="mt-4">
          <LocationSearch onSelect={addLocation} />
        </div>
      </section>

      {entries.length >= MAX_PLACES && (
        <p className="muted mt-3" role="status">
          Remove a place to compare another.
        </p>
      )}

      <div className="grid md:grid-cols-3 gap-3 mt-4" aria-live="polite">
        {entries.map(({ place, data, loading }) => (
          <div className="card p-4" key={place.id}>
            <div className="font-semibold">{place.name}</div>

            {loading ? (
              <p className="muted mt-2">Loading…</p>
            ) : !data ? (
              <p className="muted mt-2">Air quality data unavailable.</p>
            ) : (
              <>
                <div className="text-4xl font-bold value mt-2">
                  {data.value ?? "—"}
                </div>
                <div className="pill mt-2">
                  {data.category ?? "Not reported"}
                </div>
                <div className="text-xs muted mt-2">
                  {data.source === "open-meteo"
                    ? "Open-Meteo model"
                    : "WAQI station"}
                  {" · "}
                  {data.stale ? "Stale" : "Freshness checked"}
                </div>
                <div className="mt-3">
                  <Pollutants data={data.pollutants} />
                </div>
              </>
            )}

            <button
              type="button"
              className="btn mt-3"
              onClick={() => remove(place.id)}
              aria-label={`Remove ${place.name}`}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
