"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  CloudFog,
  Flame,
  HeartPulse,
  MapPin,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wind,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";

import { Pollutants } from "./pollutants";
import { FamilyBoard } from "./family-board";
import { SmogHorizon, visibilityCaption } from "./smog-horizon";
import { LocationSearch, type LocationOption } from "./location-search";
import { useAppLocation, type AppLocation } from "./location-context";

import type { AQIStandard, NormalizedAQI, WeatherData } from "@/lib/types";

import { categoryMeaning, exerciseDiscouraged } from "@/lib/aqi/us-epa";
import {
  bandIndex,
  bestWindow,
  buildHours,
  formatHour,
} from "@/lib/exposure/model";
import { familyBoard } from "@/lib/insights/family";
import {
  ADVICE_STATE_LABEL,
  adviceForBand,
  cpcbBandIndex,
  dispersion,
  dominantPollutant,
  outlook,
} from "@/lib/insights/dashboard";

import "./dashboard.css";

type DashboardAQI = NormalizedAQI & {
  trend?: Array<{ time: string; aqi: number | null }>;
};

export function DashboardClient() {
  const { location: currentLocation } = useAppLocation();

  /* A searched city stays selected across refreshes and standard changes. */
  const [selected, setSelected] = useState<AppLocation | null>(null);
  const location = selected ?? currentLocation;
  const latestRequest = useRef(0);

  const [standard, setStandard] = useState<AQIStandard>("us-epa");
  const [aqi, setAqi] = useState<DashboardAQI | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    /*
     * Browser geolocation is required for the primary Dashboard flow. Do not
     * silently fall back to Delhi or another default location.
     */
    if (!location) {
      setError(
        "Your current location is required to load live air-quality data.",
      );
      setLoading(false);
      return;
    }

    const request = ++latestRequest.current;
    /* Clear first: never show one place's readings under another's name. */
    setAqi(null);
    setWeather(null);
    setError("");
    setLoading(true);

    try {
      const qs = new URLSearchParams({
        lat: String(location.lat),
        lon: String(location.lon),
        locationName: location.name,
        standard,
      });

      const [weatherResponse, airResponse] = await Promise.all([
        fetch(`/api/weather?lat=${location.lat}&lon=${location.lon}`),
        fetch(`/api/air-quality?${qs.toString()}`),
      ]);

      const [weatherData, airData] = await Promise.all([
        weatherResponse.json(),
        airResponse.json(),
      ]);

      /* A newer location or standard was chosen while this was loading. */
      if (request !== latestRequest.current) return;

      if (!airResponse.ok) {
        throw new Error(airData?.error || "Air quality data unavailable");
      }
      if (!weatherResponse.ok) {
        throw new Error(weatherData?.error || "Weather data unavailable");
      }

      setAqi(airData);
      setWeather(weatherData);
    } catch (error) {
      if (request !== latestRequest.current) return;
      setError(
        error instanceof Error
          ? error.message
          : "Unable to load air quality data",
      );
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [location, standard]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [load]);

  const action = useMemo(() => {
    if (!aqi) {
      return "";
    }

    if (aqi.value === null) {
      return aqi.note ?? "No AQI value is available for this location.";
    }

    if (aqi.stale) {
      return "This reading is older than 3 hours. Re-check before making outdoor plans.";
    }

    /* The EPA helper must only receive a non-null EPA category. */
    if (aqi.standard === "us-epa" && aqi.category) {
      if (exerciseDiscouraged(aqi.category)) {
        return "Limit strenuous outdoor activity and reduce unnecessary exposure.";
      }

      if (aqi.category === "Moderate") {
        return "Most people can continue usual activity, while pollution-sensitive people should take extra care.";
      }
    }

    if (aqi.standard === "cpcb") {
      return "Follow the current CPCB category and reduce exposure when pollution levels are elevated.";
    }

    return "Air quality is currently in a lower-risk range on the selected AQI standard.";
  }, [aqi]);

  /*
   * Insights are plain rules over data already on screen. Stale readings are
   * never used for "good time to go out" advice.
   */
  const insights = useMemo(() => {
    if (!aqi) return null;
    const band =
      aqi.value === null
        ? null
        : aqi.standard === "cpcb"
          ? cpcbBandIndex(aqi.value)
          : bandIndex(aqi.value);
    const hours = aqi.stale ? null : buildHours(aqi.forecast);
    return {
      band,
      culprit: dominantPollutant(aqi.pollutants),
      air: dispersion(weather),
      outlook: aqi.stale ? null : outlook(aqi.forecast),
      best: hours ? bestWindow(hours, 1) : null,
      family: familyBoard(hours),
      advice: band === null || aqi.stale ? [] : adviceForBand(band),
    };
  }, [aqi, weather]);

  function chooseLocation(choice: LocationOption) {
    setSelected({
      name: choice.name,
      lat: choice.latitude,
      lon: choice.longitude,
    });
  }

  /* The Dashboard requires browser location; no silent substitute. */
  if (!location) {
    return (
      <div className="content dashboard-content">
        <section className="card">
          <div className="label">LOCATION REQUIRED</div>

          <h1>Allow your current location</h1>

          <p className="muted">
            AERIS uses your browser location to retrieve the relevant live
            air-quality and weather context. Please allow location access in
            your browser and reload the page.
          </p>
        </section>
      </div>
    );
  }

  /* Nulls are kept so each point stays on its own hour; the chart shows gaps. */
  const trend = aqi?.trend ?? [];
  const band = insights?.band ?? 0;
  const scale = aqi?.standard === "cpcb" ? "India CPCB AQI" : "US AQI";

  return (
    <div className="content dashboard-content">
      <section className="dashboard-heading">
        <div>
          <div className="label">
            {selected ? "SELECTED LOCATION" : "YOUR CURRENT LOCATION"}
          </div>

          <div className="location-title">
            <MapPin size={19} />
            <h1>{location.name}</h1>
          </div>

          {selected && (
            <button
              type="button"
              className="btn mt-2"
              onClick={() => setSelected(null)}
            >
              Use my current location
            </button>
          )}
        </div>

        <div className="dashboard-controls">
          <select
            aria-label="AQI standard"
            className="input standard-select"
            value={standard}
            onChange={(event) => setStandard(event.target.value as AQIStandard)}
          >
            <option value="us-epa">US EPA AQI</option>
            <option value="cpcb">CPCB AQI</option>
          </select>

          <button
            className="btn"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh AQI"
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </section>

      <LocationSearch onSelect={chooseLocation} />

      {error && (
        <div className="card error-card" role="alert">
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="dashboard-skeleton" role="status">
          Loading live air-quality context…
        </div>
      ) : aqi && insights ? (
        <>
          <section className={`atmo t${band}`} aria-label="Current air quality">
            <SmogHorizon band={band} />
            <div className="atmo-particles" aria-hidden="true">
              {Array.from({ length: 8 + band * 5 }, (_, i) => (
                <span
                  key={i}
                  style={
                    {
                      "--x": `${(i * 37) % 100}%`,
                      "--s": `${4 + ((i * 7) % 10)}px`,
                      "--d": `${12 + ((i * 5) % 14)}s`,
                      "--l": `-${(i * 3) % 12}s`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>

            <div className="atmo-body">
              <div>
                <div className="atmo-kicker">Right now · {scale}</div>
                <div
                  className="atmo-number"
                  aria-label={`AQI ${aqi.value ?? "unavailable"}`}
                >
                  {aqi.value ?? "—"}
                </div>
                <span className="atmo-cat">{aqi.category ?? "Unavailable"}</span>
                <p className="atmo-line">{action}</p>
                <p className="atmo-vis">{visibilityCaption(band)}</p>
              </div>

              <div className="atmo-side">
                {aqi.stale && (
                  <div className="atmo-fact" role="status">
                    <span>Heads up</span>
                    <strong>Reading is over 3 hours old</strong>
                  </div>
                )}
                <div className="atmo-fact">
                  <span>Source</span>
                  <strong>
                    {aqi.source === "open-meteo"
                      ? "Modelled estimate"
                      : (aqi.stationName ?? "Measured station")}
                  </strong>
                </div>
                {insights.best && (
                  <div className="atmo-fact">
                    <span>Cleanest hour in the next 24h</span>
                    <strong>
                      {formatHour(insights.best.startClock)} · US AQI about{" "}
                      {Math.round(insights.best.mean)}
                    </strong>
                    <br />
                    <Link href="/clock" className="atmo-link">
                      Plan my day <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </section>

          <FamilyBoard rows={insights.family} />

          {insights.advice.length > 0 && (
            <>
              <h2 className="label dash-section-title">What to do right now</h2>
              <div className="advice-grid">
                {insights.advice.map((a) => (
                  <div className={`advice ${a.state}`} key={a.key}>
                    <span className="advice-state">
                      {a.state === "ok" ? (
                        <Check size={13} aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={13} aria-hidden="true" />
                      )}
                      {ADVICE_STATE_LABEL[a.state]}
                    </span>
                    <strong>{a.title}</strong>
                    <p>{a.text}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          <h2 className="label dash-section-title">Insights</h2>
          <div className="ins-grid">
            <section className="card ins-card">
              <span className="ins-icon">
                <Flame size={18} aria-hidden="true" />
              </span>
              <div className="label">Main culprit</div>
              {insights.culprit ? (
                <>
                  <h3>{insights.culprit.label}</h3>
                  <p>
                    {insights.culprit.ratio >= 1
                      ? `About ${insights.culprit.ratio.toFixed(1)}× the WHO 24-hour guideline (${Math.round(insights.culprit.value)} vs ${insights.culprit.guideline} µg/m³).`
                      : `Highest of the tracked pollutants, but within the WHO guideline (${Math.round(insights.culprit.value)} vs ${insights.culprit.guideline} µg/m³).`}
                  </p>
                  <p className="fine">
                    Compares the current reading with WHO 2021 guideline values.
                  </p>
                </>
              ) : (
                <p>No pollutant concentrations are available to compare.</p>
              )}
            </section>

            <section className="card ins-card">
              <span className="ins-icon">
                <CloudFog size={18} aria-hidden="true" />
              </span>
              <div className="label">Weather effect</div>
              {insights.air ? (
                <>
                  <h3>{insights.air.title}</h3>
                  <p>{insights.air.text}</p>
                </>
              ) : (
                <p>Wind data is unavailable right now.</p>
              )}
            </section>

            <section className="card ins-card">
              <span className="ins-icon">
                {insights.outlook?.direction === "worse" ? (
                  <TrendingUp size={18} aria-hidden="true" />
                ) : insights.outlook?.direction === "better" ? (
                  <TrendingDown size={18} aria-hidden="true" />
                ) : (
                  <Minus size={18} aria-hidden="true" />
                )}
              </span>
              <div className="label">Next 6 hours</div>
              {insights.outlook ? (
                <>
                  <h3>
                    {insights.outlook.direction === "worse"
                      ? "Getting worse"
                      : insights.outlook.direction === "better"
                        ? "Getting better"
                        : "About the same"}
                  </h3>
                  <p>
                    {`Modelled US AQI averages about ${Math.round(insights.outlook.next6)}, compared with ${Math.round(insights.outlook.now)} now.`}
                  </p>
                </>
              ) : (
                <p>
                  No reliable short-term forecast for this reading, so AERIS will
                  not guess.
                </p>
              )}
            </section>

            <section className="card ins-card">
              <span className="ins-icon">
                <Clock size={18} aria-hidden="true" />
              </span>
              <div className="label">Best time outside</div>
              {insights.best ? (
                <>
                  <h3>Around {formatHour(insights.best.startClock)}</h3>
                  <p>
                    The cleanest daytime hour of the next 24, at US AQI about{" "}
                    {Math.round(insights.best.mean)}.
                  </p>
                  <Link href="/clock" className="atmo-link">
                    Open the Air Clock{" "}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <p>
                  A cleaner hour can only be suggested from a fresh, complete
                  forecast.
                </p>
              )}
            </section>
          </div>

          <div className="dashboard-primary-grid">
            <section className="card meaning-card">
              <div className="label">HEALTH MEANING</div>

              <h2>{aqi.category ?? "Unavailable"}</h2>

              <p className="muted">
                {aqi.standard === "us-epa" && aqi.category
                  ? categoryMeaning(aqi.category)
                  : aqi.standard === "cpcb"
                    ? "CPCB category calculated by AERIS from available hourly model data."
                    : "AQI category is currently unavailable."}
              </p>
            </section>

            <section className="card weather-card">
              <div className="label">WEATHER</div>

              <div className="weather-grid">
                <WeatherFact
                  label="Temperature"
                  value={
                    weather?.temperatureC == null
                      ? "—"
                      : `${weather.temperatureC}°C`
                  }
                />
                <WeatherFact
                  label="Humidity"
                  value={
                    weather?.humidity == null ? "—" : `${weather.humidity}%`
                  }
                />
                <WeatherFact
                  label="Wind"
                  value={
                    weather?.windKph == null ? "—" : `${weather.windKph} km/h`
                  }
                />
                <WeatherFact
                  label="Rain"
                  value={
                    weather?.precipitationMm == null
                      ? "—"
                      : `${weather.precipitationMm} mm`
                  }
                />
              </div>

              <div className="weather-note">
                <Wind size={15} />
                Weather affects pollution dispersion but does not by itself make
                outdoor air safe.
              </div>
            </section>
          </div>

          <section className="card dashboard-secondary-grid dash-gap">
            <div>
              <div className="section-head">
                <div>
                  <div className="label">POLLUTION DRIVERS</div>
                  <h2>What is driving the AQI?</h2>
                </div>

                <span className="pill">
                  {aqi.source === "open-meteo"
                    ? "Modelled estimate"
                    : "Measured station"}
                </span>
              </div>

              <div className="mt-4">
                <Pollutants data={aqi.pollutants} />
              </div>
            </div>
          </section>

          <section className="card trend-card dash-gap">
            <div className="section-head">
              <div>
                <div className="label">NEXT 48 HOURS</div>
                <h2>Pollution trend</h2>
              </div>

              <span className="text-xs muted">Open-Meteo model</span>
            </div>

            {trend.some((point) => point.aqi !== null) ? (
              <div
                className="chart-wrap"
                role="img"
                aria-label="Line chart of modelled US AQI for the next 48 hours"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trend}>
                    <XAxis
                      dataKey="time"
                      tickFormatter={(value) =>
                        new Date(value).toLocaleTimeString([], {
                          hour: "2-digit",
                        })
                      }
                      minTickGap={30}
                    />
                    <YAxis width={35} />
                    <Tooltip
                      labelFormatter={(value) =>
                        new Date(String(value)).toLocaleString()
                      }
                    />
                    <ReferenceLine y={100} strokeDasharray="4 4" />
                    <ReferenceLine y={150} strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="aqi"
                      stroke="var(--accent)"
                      fill="var(--accent)"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="muted">Forecast unavailable for this source.</p>
            )}
            <details className="mt-2">
              <summary className="cursor-pointer text-sm">
                View hourly values as text
              </summary>
              <ul className="text-sm muted grid sm:grid-cols-3 gap-1 mt-2">
                {trend.map((point) => (
                  <li key={point.time}>
                    {new Date(point.time).toLocaleString()}:{" "}
                    {point.aqi ?? "not reported"}
                  </li>
                ))}
              </ul>
            </details>
          </section>

          <div className="dashboard-disclaimer">
            <HeartPulse size={14} />
            General information only — not medical diagnosis or a guarantee of
            safety.
          </div>
        </>
      ) : null}
    </div>
  );
}

function WeatherFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="weather-fact">
      <span>{label}</span>

      <strong>{value}</strong>
    </div>
  );
}
