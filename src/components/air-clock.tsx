"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Clock, Copy } from "lucide-react";

import { useAppLocation } from "./location-context";
import {
  ASSUMPTIONS,
  BAND_NAMES,
  NO_SWAPS,
  PROFILES,
  SWAP_INFO,
  bandIndex,
  bestWindow,
  buildHours,
  dayExposure,
  formatHour,
  formatRange,
  saving,
  shiftToBest,
  swapSavings,
  verdictFor,
  type Hour,
  type OutdoorBlock,
  type ProfileId,
  type Scenario,
  type SwapId,
  type Verdict,
} from "@/lib/exposure/model";
import type { NormalizedAQI } from "@/lib/types";

import "./air-clock.css";

type Status = "loading" | "ready" | "unavailable" | "error";

const SWAP_IDS: SwapId[] = ["shift", "close", "purifier", "mask"];

const VERDICT_TEXT: Record<Verdict, { icon: string; text: string }> = {
  go: { icon: "\u2713", text: "Fine to go" },
  limit: { icon: "!", text: "Keep it short" },
  avoid: { icon: "\u2715", text: "Avoid if you can" },
};

/* Whether a block covers this clock hour (blocks may wrap past midnight). */
const covers = (b: OutdoorBlock, clock: number) =>
  (clock - b.startHour + 24) % 24 < b.hours;

export function AirClock() {
  const { location } = useAppLocation();
  const latest = useRef(0);

  const [hours, setHours] = useState<Hour[] | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [profileId, setProfileId] = useState<ProfileId>("adult");
  const [swaps, setSwaps] = useState<Scenario>(NO_SWAPS);
  const [manualStart, setManualStart] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!location) return;
    const request = ++latest.current;
    setHours(null);
    setStatus("loading");
    setError("");
    try {
      const qs = new URLSearchParams({
        lat: String(location.lat),
        lon: String(location.lon),
        locationName: location.name,
        standard: "us-epa",
      });
      const res = await fetch(`/api/air-quality?${qs.toString()}`);
      const data = (await res.json()) as NormalizedAQI & { error?: string };
      if (request !== latest.current) return;
      if (!res.ok) throw new Error(data?.error || "Air quality data unavailable");
      const built = buildHours(data.forecast);
      setStale(Boolean(data.stale));
      setHours(built);
      setStatus(built ? "ready" : "unavailable");
    } catch (e) {
      if (request !== latest.current) return;
      setError(e instanceof Error ? e.message : "Unable to load the forecast");
      setStatus("error");
    }
  }, [location]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const profile = PROFILES.find((p) => p.id === profileId) ?? PROFILES[0];

  const model = useMemo(() => {
    if (!hours) return null;
    const base = profile.blocks;
    const flexIndex = base.findIndex((b) => b.flexible);
    const moved = base.map((b, i) =>
      i === flexIndex && manualStart !== null
        ? { ...b, startHour: manualStart }
        : b,
    );
    const shown = swaps.shift ? shiftToBest(hours, moved) : moved;
    const baseline = dayExposure(hours, base, NO_SWAPS);
    const total = saving(baseline, dayExposure(hours, moved, swaps));
    const peak = new Set(
      hours
        .map((h, i) => ({ i, aqi: h.aqi }))
        .sort((a, b) => b.aqi - a.aqi || a.i - b.i)
        .slice(0, ASSUMPTIONS.peakHours)
        .map((x) => x.i),
    );
    const flex = shown[flexIndex];
    const flexMean = flex
      ? hours
          .filter((h) => covers(flex, h.clock))
          .reduce((sum, h, _, arr) => sum + h.aqi / arr.length, 0)
      : 0;
    const dirtiest = hours.reduce((a, b) => (b.aqi > a.aqi ? b : a));
    return {
      shown,
      total,
      peak,
      flex,
      flexMean,
      dirtiest,
      singles: swapSavings(hours, base),
      best: bestWindow(hours, flex?.hours ?? 1),
    };
  }, [hours, profile, swaps, manualStart]);

  function chooseProfile(id: ProfileId) {
    setProfileId(id);
    setManualStart(null);
  }

  function toggleSwap(id: SwapId) {
    setSwaps((s) => ({ ...s, [id]: !s[id] }));
    if (id === "shift") setManualStart(null);
  }

  function placeOuting(clock: number) {
    setManualStart(clock);
    setSwaps((s) => ({ ...s, shift: false }));
  }

  async function copySummary() {
    if (!model || !hours || !location) return;
    const chosen = SWAP_IDS.filter((id) => swaps[id]).map(
      (id) => SWAP_INFO[id].title,
    );
    const lines = [
      `AERIS Air Clock for ${location.name} (${profile.label})`,
      model.best
        ? `Cleanest time to be out: ${formatHour(model.best.startClock)} (AQI about ${Math.round(model.best.mean)})`
        : "",
      `Dirtiest hour: ${formatHour(model.dirtiest.clock)} (AQI ${model.dirtiest.aqi})`,
      chosen.length
        ? `Swaps: ${chosen.join(", ")}. Modelled saving about ${formatRange(model.total)} of today's exposure (estimate, not a measurement).`
        : "",
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!location) {
    return (
      <div className="content">
        <section className="card clock-pad">
          <div className="label">Location required</div>
          <h1 className="clock-h1">Allow your location</h1>
          <p className="muted">
            The Air Clock needs your location to read the local forecast.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="content">
      <section className="clock-head">
        <div>
          <div className="label">Air Clock</div>
          <h1 className="clock-h1">Your next 24 hours in {location.name}</h1>
          <p className="muted clock-sub">
            Tap any hour to move your outing there and watch what it does to the
            day\u2019s exposure.
          </p>
        </div>
      </section>

      <div
        className="clock-profiles"
        role="radiogroup"
        aria-label="Who is this plan for"
      >
        {PROFILES.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={p.id === profileId}
            className={`clock-chip ${p.id === profileId ? "on" : ""}`}
            onClick={() => chooseProfile(p.id)}
          >
            <strong>{p.label}</strong>
            <span>{p.blurb}</span>
          </button>
        ))}
      </div>

      {status === "loading" && (
        <div className="dashboard-skeleton" role="status">
          Reading the local forecast\u2026
        </div>
      )}

      {status === "error" && (
        <div className="card error-card" role="alert">
          <AlertTriangle size={18} />
          {error}
          <button className="btn" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {status === "unavailable" && (
        <div className="card clock-pad" role="status">
          <h2 className="clock-h2">No full 24-hour forecast here</h2>
          <p className="muted">
            This location\u2019s data source does not provide 24 complete
            forecast hours, so AERIS will not guess them. Try another place or
            check the Dashboard for the current reading.
          </p>
        </div>
      )}

      {status === "ready" && hours && model && (
        <>
          {stale && (
            <div className="stale-notice clock-gap" role="status">
              The underlying reading is more than 3 hours old. Treat these
              hours with extra caution.
            </div>
          )}

          <section className="card clock-pad clock-gap">
            <div className="section-head">
              <div>
                <div className="label">Hour by hour</div>
                <h2 className="clock-h2">When the air is cleanest</h2>
              </div>
              <span className="pill">Modelled US AQI</span>
            </div>

            <ol className="clock-ribbon" aria-label="Hourly US AQI forecast">
              {hours.map((h, i) => {
                const band = bandIndex(h.aqi);
                const block = model.shown.find((b) => covers(b, h.clock));
                const isBest =
                  model.best !== null &&
                  model.flex !== undefined &&
                  covers({ ...model.flex, startHour: model.best.startClock }, h.clock);
                const isFlex = Boolean(
                  block && model.flex && block.id === model.flex.id,
                );
                return (
                  <li key={h.clock}>
                    <button
                      type="button"
                      className={`clock-cell band-${band} ${block ? "has-block" : ""} ${isBest ? "is-best" : ""} ${model.peak.has(i) ? "is-peak" : ""}`}
                      aria-pressed={isFlex}
                      aria-label={`${formatHour(h.clock)}: AQI ${h.aqi}, ${BAND_NAMES[band]}${block ? `, ${block.label}` : ""}${model.peak.has(i) ? ", one of the dirtiest hours" : ""}${isBest ? ", cleanest time to be out" : ""}. Press to move your ${model.flex?.label ?? "outing"} here.`}
                      onClick={() => placeOuting(h.clock)}
                    >
                      <span className="cell-hour">
                        {i === 0 ? "Now" : formatHour(h.clock)}
                      </span>
                      <span className="cell-aqi">{h.aqi}</span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <ul className="clock-legend" aria-label="How to read the clock">
              <li>
                <span className="swatch band-0" /> Good
              </li>
              <li>
                <span className="swatch band-1" /> Moderate
              </li>
              <li>
                <span className="swatch band-2" /> Sensitive groups
              </li>
              <li>
                <span className="swatch band-3" /> Unhealthy
              </li>
              <li>
                <span className="swatch band-4" /> Very unhealthy
              </li>
              <li>Thick underline = your outdoor time</li>
              <li>Outline = cleanest hour</li>
              <li>Dashed top = one of the 4 dirtiest</li>
            </ul>

            <div className="clock-blocks">
              {model.shown.map((b) => {
                const inside = hours.filter((h) => covers(b, h.clock));
                const avg = inside.length
                  ? inside.reduce((s, h) => s + h.aqi, 0) / inside.length
                  : 0;
                const v = verdictFor(avg, profile.sensitive);
                return (
                  <div className="clock-block" key={b.id}>
                    <div>
                      <strong>{b.label}</strong>
                      <span className="muted">
                        {" "}
                        {formatHour(b.startHour)}\u2013
                        {formatHour(b.startHour + b.hours)} \u00b7 AQI about{" "}
                        {Math.round(avg)}
                      </span>
                    </div>
                    <span className={`verdict ${v}`}>
                      <span aria-hidden="true">{VERDICT_TEXT[v].icon}</span>{" "}
                      {VERDICT_TEXT[v].text}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="clock-insight">
              {model.best && model.flex && model.best.mean < model.flexMean - 5
                ? `Your ${model.flex.label.toLowerCase()} averages AQI ${Math.round(model.flexMean)}. The cleanest ${model.flex.hours === 1 ? "hour" : `${model.flex.hours}-hour window`} today is ${formatHour(model.best.startClock)} (AQI about ${Math.round(model.best.mean)}).`
                : "Your flexible outing already sits in one of the cleaner windows today."}
            </p>

            <details className="mt-2">
              <summary className="cursor-pointer text-sm">
                View the same data as a table
              </summary>
              <table className="clock-table">
                <caption className="sr-only">
                  Hourly US AQI for the next 24 hours
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Hour</th>
                    <th scope="col">AQI</th>
                    <th scope="col">Band</th>
                  </tr>
                </thead>
                <tbody>
                  {hours.map((h) => (
                    <tr key={h.clock}>
                      <td>{formatHour(h.clock)}</td>
                      <td>{h.aqi}</td>
                      <td>{BAND_NAMES[bandIndex(h.aqi)]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          <section className="card clock-pad clock-gap">
            <div className="section-head">
              <div>
                <div className="label">Small swaps</div>
                <h2 className="clock-h2">What each choice does to your day</h2>
              </div>
              <button className="btn" onClick={() => void copySummary()}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copied" : "Copy plan"}
              </button>
            </div>

            <div className="clock-total" aria-live="polite">
              <div className="clock-total-number">
                {model.total.pct > 0 ? `\u2212${formatRange(model.total)}` : "0%"}
              </div>
              <div>
                <strong>of today\u2019s modelled exposure</strong>
                <div
                  className="clock-bar"
                  role="img"
                  aria-label={`Estimated saving ${formatRange(model.total)}`}
                >
                  <span style={{ width: `${Math.min(100, model.total.pct)}%` }} />
                </div>
                <p className="muted clock-fine">
                  Pick swaps below. They are combined together, so savings are
                  never double counted.
                </p>
              </div>
            </div>

            <ul className="clock-swaps">
              {SWAP_IDS.map((id) => (
                <li key={id}>
                  <label className={`clock-swap ${swaps[id] ? "on" : ""}`}>
                    <input
                      type="checkbox"
                      checked={swaps[id]}
                      onChange={() => toggleSwap(id)}
                    />
                    <span>
                      <strong>{SWAP_INFO[id].title}</strong>
                      <span className="muted"> {SWAP_INFO[id].detail}</span>
                    </span>
                    <span className="pill">
                      alone: \u2212{formatRange(model.singles[id])}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section className="card clock-pad clock-gap">
            <h2 className="clock-h2">How these numbers are made</h2>
            <p className="muted">
              Exposure index = AQI \u00d7 breathing rate for each hour, summed
              over 24 hours. Indoors, the AQI is scaled by how much outdoor air
              gets in. It is a relative index, not micrograms, cigarettes or a
              health outcome. Every saving carries a \u00b1
              {Math.round(ASSUMPTIONS.uncertainty * 100)}% range.
            </p>
            <ul className="clock-assumptions">
              <li>
                Breathing rate: resting {ASSUMPTIONS.breathing.rest}, walking{" "}
                {ASSUMPTIONS.breathing.walk}, hard exercise{" "}
                {ASSUMPTIONS.breathing.exercise}
              </li>
              <li>
                Indoor share of outdoor air: windows open{" "}
                {ASSUMPTIONS.indoorFactor.open}, shut{" "}
                {ASSUMPTIONS.indoorFactor.closed}, purifier{" "}
                {ASSUMPTIONS.indoorFactor.purifier}
              </li>
              <li>
                Well-fitted mask lets through about{" "}
                {Math.round(ASSUMPTIONS.maskPassThrough * 100)}%
              </li>
              <li>
                Your normal day: windows open. Flexible outings are only moved
                between {formatHour(ASSUMPTIONS.earliestOuting)} and{" "}
                {formatHour(ASSUMPTIONS.latestOuting)}.
              </li>
            </ul>
            <p className="muted clock-fine">
              <Clock size={13} aria-hidden="true" /> These are planning
              assumptions. Education only, not medical advice. If anyone has
              trouble breathing, follow your doctor\u2019s advice or seek urgent
              care. Air data by Open-Meteo.com (CC BY 4.0).
            </p>
          </section>
        </>
      )}
    </div>
  );
}
