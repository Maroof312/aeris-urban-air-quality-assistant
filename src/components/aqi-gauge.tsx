import type {
  AQICategory,
  AQIStandard,
  AQISource,
} from "@/lib/types";

function categoryClass(
  category: string | null,
) {
  if (
    category === "Hazardous" ||
    category === "500+"
  ) {
    return "aqi-pill danger";
  }

  if (
    category ===
      "Very Unhealthy" ||
    category ===
      "Unhealthy"
  ) {
    return "aqi-pill warning";
  }

  return "aqi-pill";
}

export function AqiGauge({
  value,
  category,
  standard,
  source,
  measuredAt,
  stale,
}: {
  value: number | null;
  category:
    | AQICategory
    | string
    | null;
  standard: AQIStandard;
  source: AQISource;
  measuredAt: string | null;
  stale: boolean;
}) {
  const pct = Math.min(
    Math.max(
      (value ?? 0) / 500,
      0,
    ),
    1,
  );

  const circumference =
    298;

  const dash =
    circumference * pct;

  return (
    <div className="aqi-gauge">
      <div className="aqi-gauge-visual">
        <svg
          viewBox="0 0 260 180"
          className="aqi-svg"
          role="img"
          aria-label={`AQI ${
            value ?? "not reported"
          }`}
        >
          <path
            d="M 30 145 A 100 100 0 0 1 230 145"
            fill="none"
            stroke="var(--gauge-track)"
            strokeWidth="18"
            strokeLinecap="round"
          />

          <path
            d="M 30 145 A 100 100 0 0 1 230 145"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="18"
            strokeLinecap="round"
            pathLength={circumference}
            strokeDasharray={`${dash} ${circumference}`}
          />
        </svg>

        <div className="aqi-center">
          <div className="aqi-number">
            {value ?? "—"}
          </div>

          <div
            className={categoryClass(
              category,
            )}
          >
            {category ??
              "Not reported"}
          </div>
        </div>
      </div>

      <div className="aqi-meta">
        <div>
          <div className="label">
            Standard
          </div>

          <div className="meta-value">
            {standard ===
            "us-epa"
              ? "US EPA AQI"
              : "CPCB AQI"}
          </div>
        </div>

        <div>
          <div className="label">
            Source
          </div>

          <div className="meta-value">
            {source ===
            "open-meteo"
              ? "Open-Meteo model"
              : "OpenAQ station"}
          </div>
        </div>

        <div>
          <div className="label">
            Measurement
          </div>

          <div className="text-sm">
            {measuredAt
              ? new Date(
                  measuredAt,
                ).toLocaleString()
              : "Not reported"}
          </div>
        </div>

        {stale && (
          <div className="stale-notice">
            Stale &gt; 3h — AERIS will
            not recommend a “good
            time to go out.”
          </div>
        )}
      </div>
    </div>
  );
}