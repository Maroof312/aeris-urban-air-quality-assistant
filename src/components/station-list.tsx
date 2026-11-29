"use client";

import { useState } from "react";

export type Station = {
  id: string;
  lat: number;
  lon: number;
  pm25: number;
  aqi: number;
  category: string;
  measuredAt: string;
  stale: boolean;
};

const PAGE_SIZE = 25;

/** Keyboard and screen-reader alternative to the map markers. */
export function StationList({ stations }: { stations: Station[] }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  /* Current readings first, so old values never top the table. */
  const sorted = [...stations].sort(
    (a, b) => Number(a.stale) - Number(b.stale) || b.aqi - a.aqi,
  );

  return (
    <details className="mt-3">
      <summary className="cursor-pointer p-2">
        View station readings as a table ({stations.length} stations)
      </summary>
      <div
        className="overflow-x-auto"
        role="region"
        aria-label="Station readings table"
        tabIndex={0}
      >
        <table className="w-full text-sm text-left">
          <caption className="text-left muted p-2">
            Current readings first, highest first. AQI is estimated by AERIS
            from one PM2.5 reading. Readings over 3 hours old are marked stale.
          </caption>
          <thead>
            <tr>
              {[
                "Latitude, longitude",
                "Estimated US AQI",
                "Category",
                "PM2.5 (µg/m³)",
                "Measured",
              ].map((heading) => (
                <th scope="col" className="p-2" key={heading}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, shown).map((station) => (
              <tr key={station.id} className="border-t border-[var(--border)]">
                <th scope="row" className="p-2 font-normal">
                  {station.lat.toFixed(2)}, {station.lon.toFixed(2)}
                </th>
                <td className="p-2">{station.aqi}</td>
                <td className="p-2">{station.category}</td>
                <td className="p-2">{station.pm25}</td>
                <td className="p-2">
                  {new Date(station.measuredAt).toLocaleString()}
                  {station.stale && " (stale)"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown < sorted.length && (
        <button
          type="button"
          className="btn mt-2"
          onClick={() => setShown(shown + PAGE_SIZE)}
        >
          Show {Math.min(PAGE_SIZE, sorted.length - shown)} more
        </button>
      )}
    </details>
  );
}
