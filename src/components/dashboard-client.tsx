"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  RefreshCw,
  Wind,
  HeartPulse,
  MapPin,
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

import { AqiGauge } from "./aqi-gauge";
import { Pollutants } from "./pollutants";
import { LocationSearch } from "./location-search";
import { useAppLocation } from "./location-context";

import type {
  AQIStandard,
  NormalizedAQI,
  WeatherData,
} from "@/lib/types";

import {
  categoryMeaning,
  exerciseDiscouraged,
} from "@/lib/aqi/us-epa";

export function DashboardClient() {
  const {
    location,
  } = useAppLocation();

  const [
    standard,
    setStandard,
  ] =
    useState<AQIStandard>(
      "us-epa",
    );

  const [
    aqi,
    setAqi,
  ] =
    useState<NormalizedAQI | null>(
      null,
    );

  const [
    weather,
    setWeather,
  ] =
    useState<WeatherData | null>(
      null,
    );

  const [
    error,
    setError,
  ] = useState("");

  const [
    loading,
    setLoading,
  ] =
    useState(true);

  const load =
    useCallback(
      async (
        loc = location,
        std = standard,
      ) => {
        /*
         * Browser geolocation is required
         * for the primary Dashboard flow.
         *
         * Do not silently fall back to
         * Delhi or another default location.
         */
        if (!loc) {
          setError(
            "Your current location is required to load live air-quality data.",
          );

          setLoading(false);

          return;
        }

        setError("");
        setLoading(true);

        try {
          const qs =
            new URLSearchParams({
              lat: String(
                loc.lat,
              ),

              lon: String(
                loc.lon,
              ),

              locationName:
                loc.name,

              standard:
                std,
            });

          const [
            weatherResponse,
            airResponse,
          ] =
            await Promise.all([
              fetch(
                `/api/weather?lat=${loc.lat}&lon=${loc.lon}`,
              ),

              fetch(
                `/api/air-quality?${qs.toString()}`,
              ),
            ]);

          const [
            weatherData,
            airData,
          ] =
            await Promise.all([
              weatherResponse.json(),
              airResponse.json(),
            ]);

          if (
            !airResponse.ok ||
            !airData ||
            airData.value === null
          ) {
            throw new Error(
              airData?.error ||
                "Air quality data unavailable",
            );
          }

          if (
            !weatherResponse.ok
          ) {
            throw new Error(
              weatherData?.error ||
                "Weather data unavailable",
            );
          }

          setAqi(
            airData,
          );

          setWeather(
            weatherData,
          );
        } catch (
          error
        ) {
          setError(
            error instanceof
              Error
              ? error.message
              : "Unable to load air quality data",
          );
        } finally {
          setLoading(
            false,
          );
        }
      },
      [
        location,
        standard,
      ],
    );

  useEffect(() => {
  const timer = window.setTimeout(() => {
    void load();
  }, 0);

  return () => window.clearTimeout(timer);
}, [load]);

  const action =
    useMemo(() => {
      if (!aqi) {
        return "";
      }

      if (
        aqi.stale
      ) {
        return "This reading is older than 3 hours. Re-check before making outdoor plans.";
      }

      /*
       * CPCB and US EPA categories
       * are not necessarily the same
       * strings. The EPA helper must
       * therefore only receive a
       * non-null category.
       */
      if (
        aqi.standard ===
          "us-epa" &&
        aqi.category
      ) {
        if (
          exerciseDiscouraged(
            aqi.category,
          )
        ) {
          return "Limit strenuous outdoor activity and reduce unnecessary exposure.";
        }

        if (
          aqi.category ===
          "Moderate"
        ) {
          return "Most people can continue usual activity, while pollution-sensitive people should take extra care.";
        }
      }

      if (
        aqi.standard ===
        "cpcb"
      ) {
        return "Follow the current CPCB category and reduce exposure when pollution levels are elevated.";
      }

      return "Air quality is currently in a lower-risk range on the selected AQI standard.";
    }, [aqi]);

  function chooseLocation(
    selected: {
      name: string;
      latitude: number;
      longitude: number;
    },
  ) {
    const next =
      {
        name:
          selected.name,

        lat:
          selected.latitude,

        lon:
          selected.longitude,
      };

    void load(
      next,
      standard,
    );
  }

  /*
   * The Dashboard requires
   * browser location. We do not
   * silently substitute another
   * location.
   */
  if (!location) {
    return (
      <div className="content dashboard-content">
        <section className="card">
          <div className="label">
            LOCATION REQUIRED
          </div>

          <h1>
            Allow your current location
          </h1>

          <p className="muted">
            AERIS uses your browser location
            to retrieve the relevant live
            air-quality and weather context.
            Please allow location access
            in your browser and reload the
            page.
          </p>
        </section>
      </div>
    );
  }

  const trend =
    aqi?.hourlyTimes
      ?.map(
        (
          time,
          index,
        ) => ({
          time,
          aqi:
            aqi.hourlyUsAqi?.[
              index
            ] ?? null,
        }),
      )
      .filter(
        (
          item,
        ) =>
          item.aqi !==
          null,
      ) ?? [];

  return (
    <div className="content dashboard-content">
      <section className="dashboard-heading">
        <div>
          <div className="label">
            YOUR CURRENT LOCATION
          </div>

          <div className="location-title">
            <MapPin
              size={19}
            />

            <h1>
              {location.name}
            </h1>
          </div>

          <p className="muted">
            Live AQI context for your
            current browser location.
          </p>
        </div>

        <div className="dashboard-controls">
          <select
            aria-label="AQI standard"
            className="input standard-select"
            value={standard}
            onChange={(
              event,
            ) =>
              setStandard(
                event.target
                  .value as AQIStandard,
              )
            }
          >
            <option value="us-epa">
              US EPA AQI
            </option>

            <option value="cpcb">
              CPCB AQI
            </option>
          </select>

          <button
            className="btn"
            onClick={() =>
              void load()
            }
            disabled={
              loading
            }
            aria-label="Refresh AQI"
          >
            <RefreshCw
              size={16}
            />
          </button>
        </div>
      </section>

      <LocationSearch
        onSelect={
          chooseLocation
        }
      />

      {error && (
        <div className="card error-card">
          <AlertTriangle
            size={18}
          />

          {error}
        </div>
      )}

      {loading ? (
        <div className="dashboard-skeleton">
          Loading live air-quality
          context…
        </div>
      ) : aqi ? (
        <>
          <div className="dashboard-primary-grid">
            <section className="card hero-card">
              <AqiGauge
                value={
                  aqi.value
                }
                category={
                  aqi.category
                }
                standard={
                  aqi.standard
                }
                source={
                  aqi.source
                }
                measuredAt={
                  aqi.measuredAt
                }
                stale={
                  aqi.stale
                }
              />

              <div className="action-box">
                <div className="label">
                  WHAT MATTERS NOW
                </div>

                <p>
                  {action}
                </p>
              </div>
            </section>

            <section className="card meaning-card">
              <div className="label">
                HEALTH MEANING
              </div>

              <h2>
                {aqi.category ??
                  "Unavailable"}
              </h2>

              <p className="muted">
                {aqi.standard ===
                  "us-epa" &&
                aqi.category
                  ? categoryMeaning(
                      aqi.category,
                    )
                  : aqi.standard ===
                      "cpcb"
                    ? "CPCB category calculated by AERIS from available hourly model data."
                    : "AQI category is currently unavailable."}
              </p>

              <div className="mini-facts">
                <div>
                  <span>
                    Source
                  </span>

                  <strong>
                    {aqi.source ===
                    "open-meteo"
                      ? "Model"
                      : "Station"}
                  </strong>
                </div>

                <div>
                  <span>
                    Freshness
                  </span>

                  <strong>
                    {aqi.stale
                      ? "Stale"
                      : "Fresh"}
                  </strong>
                </div>

                <div>
                  <span>
                    Standard
                  </span>

                  <strong>
                    {aqi.standard ===
                    "us-epa"
                      ? "EPA"
                      : "CPCB"}
                  </strong>
                </div>
              </div>
            </section>
          </div>

          <div className="dashboard-secondary-grid">
            <section className="card">
              <div className="section-head">
                <div>
                  <div className="label">
                    POLLUTION DRIVERS
                  </div>

                  <h2>
                    What is driving the AQI?
                  </h2>
                </div>

                <span className="pill">
                  {aqi.source ===
                  "open-meteo"
                    ? "Modelled estimate"
                    : "Measured station"}
                </span>
              </div>

              <div className="mt-4">
                <Pollutants
                  data={
                    aqi.pollutants
                  }
                />
              </div>
            </section>

            <section className="card weather-card">
              <div className="label">
                WEATHER
              </div>

              <div className="weather-grid">
                <WeatherFact
                  label="Temperature"
                  value={
                    weather?.temperatureC ==
                    null
                      ? "—"
                      : `${weather.temperatureC}°C`
                  }
                />

                <WeatherFact
                  label="Humidity"
                  value={
                    weather?.humidity ==
                    null
                      ? "—"
                      : `${weather.humidity}%`
                  }
                />

                <WeatherFact
                  label="Wind"
                  value={
                    weather?.windKph ==
                    null
                      ? "—"
                      : `${weather.windKph} km/h`
                  }
                />

                <WeatherFact
                  label="Rain"
                  value={
                    weather?.precipitationMm ==
                    null
                      ? "—"
                      : `${weather.precipitationMm} mm`
                  }
                />
              </div>

              <div className="weather-note">
                <Wind
                  size={15}
                />

                Weather affects pollution
                dispersion but does not
                by itself make outdoor air
                safe.
              </div>
            </section>
          </div>

          <section className="card trend-card">
            <div className="section-head">
              <div>
                <div className="label">
                  NEXT 48 HOURS
                </div>

                <h2>
                  Pollution trend
                </h2>
              </div>

              <span className="text-xs muted">
                Open-Meteo model
              </span>
            </div>

            {trend.length >
            0 ? (
              <div className="chart-wrap">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <AreaChart
                    data={
                      trend
                    }
                  >
                    <XAxis
                      dataKey="time"
                      tickFormatter={(
                        value,
                      ) =>
                        new Date(
                          value,
                        ).toLocaleTimeString(
                          [],
                          {
                            hour:
                              "2-digit",
                          },
                        )
                      }
                      minTickGap={
                        30
                      }
                    />

                    <YAxis
                      width={
                        35
                      }
                    />

                    <Tooltip
                      labelFormatter={(
                        value,
                      ) =>
                        new Date(
                          String(
                            value,
                          ),
                        ).toLocaleString()
                      }
                    />

                    <ReferenceLine
                      y={
                        100
                      }
                      strokeDasharray="4 4"
                    />

                    <ReferenceLine
                      y={
                        150
                      }
                      strokeDasharray="4 4"
                    />

                    <Area
                      type="monotone"
                      dataKey="aqi"
                      stroke="var(--accent)"
                      fill="var(--accent)"
                      fillOpacity={
                        0.12
                      }
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="muted">
                Forecast unavailable
                for this source.
              </p>
            )}
          </section>

          <div className="dashboard-disclaimer">
            <HeartPulse
              size={14}
            />

            General information only —
            not medical diagnosis or a
            guarantee of safety.
          </div>
        </>
      ) : null}
    </div>
  );
}

function WeatherFact({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="weather-fact">
      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>
    </div>
  );
}