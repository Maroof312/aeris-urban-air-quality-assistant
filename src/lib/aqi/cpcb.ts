export type CPCBResult = {
  value: number | null;
  category: string | null;
  reason?: string;
};

type Pollutant = "pm10" | "pm2_5" | "no2" | "o3" | "co" | "so2" | "nh3";

/** [concentrationLow, concentrationHigh, indexLow, indexHigh]. CO is in mg/m3, the rest in ug/m3. */
type Band = readonly [number, number, number, number];

// TODO-VERIFY every row against the official CPCB National AQI document
// (cite document and page here once checked).
const BANDS: Record<Pollutant, readonly Band[]> = {
  pm10: [[0, 50, 0, 50], [51, 100, 51, 100], [101, 250, 101, 200], [251, 350, 201, 300], [351, 430, 301, 400], [431, Infinity, 401, 500]],
  pm2_5: [[0, 30, 0, 50], [31, 60, 51, 100], [61, 90, 101, 200], [91, 120, 201, 300], [121, 250, 301, 400], [251, Infinity, 401, 500]],
  no2: [[0, 40, 0, 50], [41, 80, 51, 100], [81, 180, 101, 200], [181, 280, 201, 300], [281, 400, 301, 400], [401, Infinity, 401, 500]],
  o3: [[0, 50, 0, 50], [51, 100, 51, 100], [101, 168, 101, 200], [169, 208, 201, 300], [209, 748, 301, 400], [749, Infinity, 401, 500]],
  co: [[0, 1, 0, 50], [1.1, 2, 51, 100], [2.1, 10, 101, 200], [10.1, 17, 201, 300], [17.1, 34, 301, 400], [34.1, Infinity, 401, 500]],
  so2: [[0, 40, 0, 50], [41, 80, 51, 100], [81, 380, 101, 200], [381, 800, 201, 300], [801, 1600, 301, 400], [1601, Infinity, 401, 500]],
  nh3: [[0, 200, 0, 50], [201, 400, 51, 100], [401, 800, 101, 200], [801, 1200, 201, 300], [1201, 1800, 301, 400], [1801, Infinity, 401, 500]],
};

/** Pollutants averaged over 24 hours. The rest (O3, CO) use an 8-hour statistic. */
const DAILY_AVERAGED: ReadonlySet<Pollutant> = new Set(["pm10", "pm2_5", "no2", "so2", "nh3"]);
const MIN_VALID_HOURS = 16;
const MIN_POLLUTANTS = 3;

/**
 * Linear interpolation inside the pollutant's band.
 *
 * The published bands have gaps (for example PM2.5 30 then 31, CO 1.0 then 1.1),
 * so a measured 30.5 belongs to neither. Such a value is treated as the start of
 * the next band instead of being dropped: dropping it silently understated the
 * overall index whenever that pollutant was the dominant one.
 * TODO-VERIFY: check this convention against the CPCB document.
 *
 * Above the last band's lower bound the index is held at that band's lower
 * index (401). TODO-VERIFY how CPCB extends the Severe band.
 */
function subIndex(value: number, bands: readonly Band[]): number | null {
  if (!Number.isFinite(value) || value < 0) return null;

  for (const [lo, hi, indexLo, indexHi] of bands) {
    if (value > hi) continue;
    if (!Number.isFinite(hi)) return indexLo;

    const concentration = Math.max(value, lo);
    return ((indexHi - indexLo) / (hi - lo)) * (concentration - lo) + indexLo;
  }

  return null;
}

export function cpcbCategory(aqi: number) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Satisfactory";
  if (aqi <= 200) return "Moderate";
  if (aqi <= 300) return "Poor";
  if (aqi <= 400) return "Very Poor";
  return "Severe";
}

export function cpcbCoUgM3ToMgM3(value: number) {
  return value / 1000;
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function computeCpcb(
  values: Partial<Record<Pollutant, number[]>>,
): CPCBResult {
  const representative: Partial<Record<Pollutant, number>> = {};

  for (const key of Object.keys(BANDS) as Pollutant[]) {
    const hours = (values[key] ?? []).filter(Number.isFinite);

    if (DAILY_AVERAGED.has(key)) {
      if (hours.length >= MIN_VALID_HOURS) representative[key] = mean(hours);
    } else if (hours.length > 0) {
      // TODO-VERIFY: CPCB specifies the maximum 8-hour running average for O3 and
      // CO. This takes the maximum of the supplied values, which can overstate.
      representative[key] = Math.max(...hours);
    }
  }

  const available = Object.keys(representative) as Pollutant[];
  const hasParticulate =
    representative.pm2_5 !== undefined || representative.pm10 !== undefined;

  if (available.length < MIN_POLLUTANTS || !hasParticulate) {
    return {
      value: null,
      category: null,
      reason:
        "At least 3 pollutants including PM2.5 or PM10 are required; 24h pollutants need at least 16 valid hours.",
    };
  }

  const indexes: number[] = [];
  for (const key of available) {
    const concentration = representative[key];
    if (concentration === undefined) continue;
    const index = subIndex(concentration, BANDS[key]);
    if (index !== null) indexes.push(index);
  }

  if (indexes.length === 0) {
    return {
      value: null,
      category: null,
      reason: "No pollutant sub-index could be computed.",
    };
  }

  const value = Math.round(Math.max(...indexes));
  return { value, category: cpcbCategory(value) };
}
