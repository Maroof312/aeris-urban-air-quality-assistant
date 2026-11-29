"use client";
import { useState } from "react";
import type { Plan } from "@/lib/plan/schema";
import { useAppLocation } from "@/components/location-context";

const HOUSEHOLDS = [
  "Adults only",
  "Children at home",
  "Older adults at home",
  "Someone pregnant",
  "Someone with a heart or lung condition",
];
const COMMUTES = [
  "Public transport",
  "Walking or cycling",
  "Two-wheeler",
  "Private car",
  "Mostly at home",
];
export default function PlannerPage() {
  const { location } = useAppLocation();
  const [household, setHousehold] = useState("");
  const [commute, setCommute] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"routine" | "indoor">("routine");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<
    (Partial<Plan> & { aiGenerated?: boolean }) | null
  >(null);
  async function generate() {
    if (!location) return;
    setLoading(true);
    setPlan(null);
    setError("");
    try {
      const r = await fetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode,
          lat: location.lat,
          lon: location.lon,
          locationName: location.name,
          /* Only what the user chose is sent: nothing is assumed. */
          preferences: {
            ...(household && { household }),
            ...(commute && { commute }),
          },
        }),
      });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error || "Unable to generate a plan.");
      setPlan(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to generate a plan.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="content">
      <div className="card p-5">
        <div className="label">Daily Planner</div>
        <h1 className="text-2xl font-bold mt-1">
          Build a lower-exposure routine
        </h1>
        <p className="muted mt-2">
          A forecast can suggest lower pollution, but AERIS never calls a period
          “safe”.
        </p>
        <p className="text-sm mt-2">Planning for {location?.name}</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-4">
          {(
            [
              ["Household", household, setHousehold, HOUSEHOLDS],
              ["Usual commute", commute, setCommute, COMMUTES],
            ] as const
          ).map(([label, value, set, options]) => (
            <label className="text-sm" key={label}>
              {label}
              <select
                className="input mt-1"
                value={value}
                onChange={(event) => set(event.target.value)}
              >
                <option value="">Not specified</option>
                {options.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="flex gap-2 mt-4">
          <button
            className={`btn ${mode === "routine" ? "btn-primary" : ""}`}
            aria-pressed={mode === "routine"}
            onClick={() => setMode("routine")}
          >
            Routine
          </button>
          <button
            className={`btn ${mode === "indoor" ? "btn-primary" : ""}`}
            aria-pressed={mode === "indoor"}
            onClick={() => setMode("indoor")}
          >
            Indoor
          </button>
          <button className="btn ml-auto" onClick={generate} disabled={loading}>
            {loading ? "Generating…" : "Generate plan"}
          </button>
        </div>
      </div>
      <p className="sr-only" role="status">
        {loading ? "Generating plan" : plan ? "Plan ready" : ""}
      </p>
      {error && (
        <div className="card error-card mt-4" role="alert">
          {error}
        </div>
      )}
      {plan && (
        <div className="mt-4">
          <div className="card p-5">
            <div className="pill mb-3">
              {plan.aiGenerated === false
                ? "Rule-based plan (AI unavailable)"
                : "AI-generated plan"}
            </div>
            <p className="text-lg">{plan.summary}</p>
            <div className="grid md:grid-cols-2 gap-3 mt-4">
              {plan.items?.map((x, i) => (
                <div
                  className="border border-[var(--border)] rounded-xl p-4"
                  key={i}
                >
                  <h2 className="font-semibold">{x.title}</h2>
                  <div className="text-xs muted mt-1">{x.when}</div>
                  <p className="mt-3">{x.action}</p>
                  <p className="text-sm muted">{x.why}</p>
                  <div className="text-xs mt-3 text-emerald-300">
                    {x.impact?.explanation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
