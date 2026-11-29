"use client";

import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";

import { useEffect, useState } from "react";

import "leaflet/dist/leaflet.css";

import { StationList, type Station } from "./station-list";

/* Old readings are grey so they do not read as current conditions. */
const STALE_COLOR = "#6b7280";

function markerColor(category: string) {
  switch (category) {
    case "Good":
      return "#10b981";

    case "Moderate":
      return "#f59e0b";

    case "Unhealthy for Sensitive Groups":
      return "#f97316";

    case "Unhealthy":
      return "#ef4444";

    case "Very Unhealthy":
      return "#a855f7";

    default:
      return "#7f1d1d";
  }
}

export function WorldAQIMap() {
  const [markers, setMarkers] = useState<Station[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/openaq/map");

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Map unavailable");
        }

        if (!cancelled) {
          setMarkers(data.markers ?? []);
        }
      } catch (error) {
        if (!cancelled) {
          setError(error instanceof Error ? error.message : "Map unavailable");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="world-map-loading" role="status">
        Loading live worldwide station data…
      </div>
    );
  }

  if (error) {
    return (
      <div className="world-map-error" role="alert">
        {error}
      </div>
    );
  }

  return (
    <>
      <div
        className="world-map"
        role="region"
        aria-label="Map of air-quality stations. A table of the same readings follows the map."
      >
        <MapContainer
          center={[20, 0]}
          zoom={2}
          minZoom={2}
          maxZoom={10}
          scrollWheelZoom
          worldCopyJump
          className="world-map-container"
        >
          <TileLayer
            attribution="© OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {markers.map((marker) => (
            <CircleMarker
              key={marker.id}
              center={[marker.lat, marker.lon]}
              radius={7}
              pathOptions={{
                color: marker.stale
                  ? STALE_COLOR
                  : markerColor(marker.category),
                fillColor: marker.stale
                  ? STALE_COLOR
                  : markerColor(marker.category),
                fillOpacity: 0.75,
                weight: 1,
              }}
            >
              <Popup>
                <div className="map-popup">
                  <strong>AQI {marker.aqi}</strong>

                  <div>{marker.category}</div>

                  <div>PM2.5: {marker.pm25} µg/m³</div>

                  <div>{new Date(marker.measuredAt).toLocaleString()}</div>

                  {marker.stale && (
                    <div>Stale: this reading is over 3 hours old.</div>
                  )}

                  <small>
                    OpenAQ station · US EPA AQI estimated from PM2.5
                  </small>
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>

        <div className="map-legend">
          <span>Grey: older than 3 hours</span>
          <span>
            <i className="legend-dot good" />
            Good
          </span>

          <span>
            <i className="legend-dot moderate" />
            Moderate
          </span>

          <span>
            <i className="legend-dot unhealthy" />
            Unhealthy+
          </span>
        </div>
      </div>
      <StationList stations={markers} />
    </>
  );
}
