/*
 * Deterministic dashboard insights. Everything here is a plain rule over the
 * data AERIS already fetched, so the numbers can be explained and tested.
 */
import type {
  ForecastPoint,
  PollutantName,
  PollutantReading,
  WeatherData,
} from "@/lib/types";

/** WHO 2021 air quality guideline values in µg/m³ (24-hour; ozone is 8-hour). */
export const WHO_GUIDELINE_UGM3: Partial<Record<PollutantName, number>> = {
  pm2_5: 15,
  pm10: 45,
  no2: 25,
  so2: 40,
  o3: 100,
  co: 4000,
};

export type Culprit = {
  name: PollutantName;
  label: string;
  value: number;
  guideline: number;
  ratio: number;
};

/** The pollutant furthest above its WHO guideline, or null if none can be compared. */
export function dominantPollutant(
  pollutants: Record<PollutantName, PollutantReading>,
): Culprit | null {
  let best: Culprit | null = null;
  for (const name of Object.keys(WHO_GUIDELINE_UGM3) as PollutantName[]) {
    const guideline = WHO_GUIDELINE_UGM3[name];
    const p = pollutants[name];
    /* Only concentrations can be compared; station sub-indices cannot. */
    if (
      !guideline ||
      !p ||
      !p.reported ||
      p.value === null ||
      !/^[µμu]g\/m³$/.test(p.unit)
    ) {
      continue;
    }
    const ratio = p.value / guideline;
    if (!best || ratio > best.ratio) {
      best = { name, label: p.label, value: p.value, guideline, ratio };
    }
  }
  return best;
}

export type Dispersion = {
  level: "trapped" | "mixed" | "clearing";
  title: string;
  text: string;
};

/** Whether today's weather is likely to trap or clear pollution. */
export function dispersion(
  weather: Pick<WeatherData, "windKph" | "humidity" | "precipitationMm"> | null,
): Dispersion | null {
  if (!weather || weather.windKph === null) return null;
  if ((weather.precipitationMm ?? 0) >= 0.5) {
    return {
      level: "clearing",
      title: "Rain is helping",
      text: "Rain washes particles out of the air, so levels may ease.",
    };
  }
  if (weather.windKph >= 15) {
    return {
      level: "clearing",
      title: "Breezy, so smog disperses",
      text: "A steady wind spreads pollution out and brings in cleaner air.",
    };
  }
  if (weather.windKph < 8) {
    const damp = (weather.humidity ?? 0) >= 60;
    return {
      level: "trapped",
      title: damp ? "Calm and damp: smog lingers" : "Calm air: smog lingers",
      text: damp
        ? "Little wind and high humidity let pollution hang near the ground."
        : "With so little wind, pollution is not being carried away.",
    };
  }
  return {
    level: "mixed",
    title: "Light wind",
    text: "Some mixing, but not enough to clear the air quickly.",
  };
}

export type Outlook = {
  direction: "worse" | "better" | "steady";
  now: number;
  next6: number;
  changePct: number;
};

/** Compares the next 6 modelled hours with the current hour (US AQI). */
export function outlook(forecast: ForecastPoint[] | undefined): Outlook | null {
  if (!forecast || forecast.length < 7) return null;
  const now = forecast[0].usAqi;
  const next = forecast.slice(1, 7).map((p) => p.usAqi);
  if (now === null || next.some((v) => v === null)) return null;
  const next6 = (next as number[]).reduce((a, b) => a + b, 0) / 6;
  const changePct = now > 0 ? ((next6 - now) / now) * 100 : 0;
  const direction =
    changePct >= 15 ? "worse" : changePct <= -15 ? "better" : "steady";
  return { direction, now, next6, changePct };
}

/** Band 0-5 for the India CPCB scale (Good ... Severe). */
export function cpcbBandIndex(value: number): number {
  if (value <= 50) return 0;
  if (value <= 100) return 1;
  if (value <= 200) return 2;
  if (value <= 300) return 3;
  if (value <= 400) return 4;
  return 5;
}

export type AdviceState = "ok" | "care" | "act";
export type Advice = {
  key: "exercise" | "windows" | "mask" | "purifier";
  title: string;
  state: AdviceState;
  text: string;
};

export const ADVICE_STATE_LABEL: Record<AdviceState, string> = {
  ok: "No action",
  care: "Take care",
  act: "Do this",
};

type Row = [AdviceState, string];
const EXERCISE: Row[] = [
  ["ok", "A good day for outdoor exercise."],
  ["ok", "Fine for most people. Sensitive groups should ease off."],
  ["care", "Keep outdoor exercise short, or move it indoors."],
  ["act", "Move hard exercise indoors."],
  ["act", "Exercise indoors only."],
  ["act", "Exercise indoors only."],
];
const WINDOWS: Row[] = [
  ["ok", "Open windows to freshen the home."],
  ["ok", "Ventilate briefly in the cleanest hours."],
  ["care", "Ventilate only in the cleanest hours."],
  ["act", "Keep windows shut except at the cleanest hour."],
  ["act", "Keep windows and doors shut."],
  ["act", "Keep windows and doors shut."],
];
const MASK: Row[] = [
  ["ok", "Not needed."],
  ["ok", "Not needed for most people."],
  ["care", "Sensitive groups: a fitted N95-type mask on longer trips."],
  ["act", "Wear a well-fitted N95-type mask outdoors."],
  ["act", "Wear a fitted N95-type mask for any trip outside."],
  ["act", "Wear a fitted N95-type mask for any trip outside."],
];
const PURIFIER: Row[] = [
  ["ok", "Optional today."],
  ["ok", "Helpful if you already have one."],
  ["care", "Run it in the room you use most."],
  ["act", "Run it all day and keep one clean room for sleep."],
  ["act", "Run it all day and keep one clean room for sleep."],
  ["act", "Run it all day and keep one clean room for sleep."],
];

/** Four simple actions for the current band (0-5). */
export function adviceForBand(band: number): Advice[] {
  const i = Math.max(0, Math.min(5, Math.round(band)));
  const make = (
    key: Advice["key"],
    title: string,
    rows: Row[],
  ): Advice => ({ key, title, state: rows[i][0], text: rows[i][1] });
  return [
    make("exercise", "Exercise", EXERCISE),
    make("windows", "Windows", WINDOWS),
    make("mask", "Mask", MASK),
    make("purifier", "Purifier", PURIFIER),
  ];
}
