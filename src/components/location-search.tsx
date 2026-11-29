"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";

export type LocationOption = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
};

type LocationSearchProps = {
  onSelect: (location: LocationOption) => void;
};

export function LocationSearch({
  onSelect,
}: LocationSearchProps) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<LocationOption[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = q.trim();

    const id = window.setTimeout(async () => {
      if (query.length < 2) {
        setItems([]);
        setBusy(false);
        return;
      }

      setBusy(true);

      try {
        const response = await fetch(
          `/api/geocode?name=${encodeURIComponent(query)}`,
        );

        if (!response.ok) {
          setItems([]);
          return;
        }

        const data = await response.json();

        setItems(
          Array.isArray(data.results)
            ? data.results
            : [],
        );
      } catch {
        setItems([]);
      } finally {
        setBusy(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(id);
    };
  }, [q]);

  return (
    <div className="relative">
      <div className="flex gap-2">
        <Search
          size={18}
          className="absolute left-3 top-3 text-[var(--muted)]"
        />

        <input
          className="input pl-10"
          value={q}
          onChange={(event) =>
            setQ(event.target.value)
          }
          placeholder="Search city or region…"
          aria-label="Search location"
        />
      </div>

      {(busy || items.length > 0) && (
        <div className="absolute left-0 right-0 top-[48px] z-40 card p-1 max-h-64 overflow-auto">
          {busy ? (
            <div className="p-3 text-sm muted">
              Searching…
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                className="w-full text-left rounded-lg px-3 py-2 hover:bg-[var(--surface-2)]"
                onClick={() => {
                  onSelect(item);

                  setQ(
                    `${item.name}${
                      item.country
                        ? `, ${item.country}`
                        : ""
                    }`,
                  );

                  setItems([]);
                }}
              >
                <div className="text-sm font-medium">
                  {item.name}
                </div>

                <div className="text-xs muted">
                  {[
                    item.admin1,
                    item.country,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}