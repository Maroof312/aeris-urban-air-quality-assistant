/*
 * Air Clock exposure model.
 *
 * Turns the next 24 modelled hours of US AQI into a RELATIVE exposure index
 * ("AQI-hours") for one person's day, then compares a normal day with a day
 * that uses small swaps. It never reports micrograms, cigarettes or health
 * outcomes: AERIS has no verified basis for those. Every factor below is a
 * labelled planning assumption, and every saving is shown as a range.
 *
 * The same inputs always give the same output. No AI is involved, so the
 * assistant can explain these numbers but cannot invent them.
 */

export type Activity = "rest" | "walk" | "exercise";
export type SwapId = "shift" | "close" | "purifier" | "mask";
export type Scenario = Record<SwapId, boolean>;
export type ProfileId = "adult" | "child" | "elder" | "worker";

/** One forecast hour: the location's clock hour (0-23) and its US AQI. */
export type Hour = { clock: number; aqi: number };

export type OutdoorBlock = {
  id: string;
  label: string;
  /** Clock hour the block starts at (0-23). */
  startHour: number;
  hours: number;
  activity: Activity;
  /** Flexible blocks may be moved to a cleaner time. */
  flexible: boolean;
};

export const ASSUMPTIONS = {
  /** Relative breathing rate per activity. Walking ~2x resting is a common rule of thumb. */
  breathing: { rest: 1, walk: 2, exercise: 3 } satisfies Record<Activity, number>,
  /** Share of outdoor air that reaches the breathing zone indoors. */
  indoorFactor: { open: 0.9, closed: 0.6, purifier: 0.3 },
  /** Share of particles a well-fitted N95-type mask lets through. */
  maskPassThrough: 0.3,
  /** Every saving is shown as estimate +/- this fraction. */
  uncertainty: 0.25,
  /** Number of highest-AQI hours treated as "the peak". */
  peakHours: 4,
  /** Flexible outings are only moved into these clock hours. */
  earliestOuting: 6,
  latestOuting: 20,
} as const;

export const NO_SWAPS: Scenario = {
  shift: false,
  close: false,
  purifier: false,
  mask: false,
};

export const SWAP_INFO: Record<SwapId, { title: string; detail: string }> = {
  shift: {
    title: "Move the flexible outing",
    detail: "Do your flexible walk or play in the cleanest hours of the day.",
  },
  close: {
    title: "Close up at the peak",
    detail: "Keep windows and doors shut during the dirtiest hours.",
  },
  purifier: {
    title: "Run a purifier indoors",
    detail: "A purifier or a sealed clean room lowers the indoor share.",
  },
  mask: {
    title: "Fitted mask outside",
    detail: "A well-fitted N95-type mask for every outdoor block.",
  },
};

export type Profile = {
  id: ProfileId;
  label: string;
  sensitive: boolean;
  blurb: string;
  blocks: OutdoorBlock[];
};

export const PROFILES: readonly Profile[] = [
  {
    id: "adult",
    label: "Working adult",
    sensitive: false,
    blurb: "Morning commute plus an evening walk.",
    blocks: [
      { id: "commute", label: "Commute", startHour: 8, hours: 1, activity: "walk", flexible: false },
      { id: "walk", label: "Evening walk", startHour: 17, hours: 1, activity: "walk", flexible: true },
    ],
  },
  {
    id: "child",
    label: "School child",
    sensitive: true,
    blurb: "School run plus after-school play.",
    blocks: [
      { id: "school", label: "School run", startHour: 7, hours: 1, activity: "walk", flexible: false },
      { id: "play", label: "Outdoor play", startHour: 16, hours: 1, activity: "exercise", flexible: true },
    ],
  },
  {
    id: "elder",
    label: "Elder or asthma",
    sensitive: true,
    blurb: "A morning walk and a market trip.",
    blocks: [
      { id: "walk", label: "Morning walk", startHour: 6, hours: 1, activity: "walk", flexible: true },
      { id: "market", label: "Market trip", startHour: 11, hours: 1, activity: "walk", flexible: false },
    ],
  },
  {
    id: "worker",
    label: "Outdoor worker",
    sensitive: false,
    blurb: "A long outdoor shift with little flexibility.",
    blocks: [
      { id: "shift", label: "Outdoor work", startHour: 9, hours: 4, activity: "walk", flexible: false },
      { id: "errand", label: "Evening errand", startHour: 18, hours: 1, activity: "walk", flexible: true },
    ],
  },
];

/** Builds 24 consecutive forecast hours, or null if any hour is missing. */
export function buildHours(
  forecast: ReadonlyArray<{ time: string; usAqi: number | null }> | undefined,
): Hour[] | null {
  if (!forecast || forecast.length < 24) return null;
  const hours: Hour[] = [];
  for (const point of forecast.slice(0, 24)) {
    const clock = Number(point.time.slice(11, 13));
    if (
      point.usAqi === null ||
      !Number.isFinite(point.usAqi) ||
      !Number.isInteger(clock) ||
      clock < 0 ||
      clock > 23
    ) {
      return null;
    }
    hours.push({ clock, aqi: point.usAqi });
  }
  return new Set(hours.map((h) => h.clock)).size === 24 ? hours : null;
}

/** US EPA AQI band index 0-5 (Good ... Hazardous). */
export function bandIndex(aqi: number): number {
  if (aqi <= 50) return 0;
  if (aqi <= 100) return 1;
  if (aqi <= 150) return 2;
  if (aqi <= 200) return 3;
  if (aqi <= 300) return 4;
  return 5;
}

export const BAND_NAMES = [
  "Good",
  "Moderate",
  "Unhealthy for sensitive groups",
  "Unhealthy",
  "Very unhealthy",
  "Hazardous",
] as const;

export function formatHour(clock: number): string {
  const h = ((clock % 24) + 24) % 24;
  const suffix = h < 12 ? "am" : "pm";
  return `${h % 12 === 0 ? 12 : h % 12}${suffix}`;
}

function indicesOf(hours: Hour[], block: OutdoorBlock): number[] {
  const found: number[] = [];
  for (let k = 0; k < block.hours; k++) {
    const i = hours.findIndex((h) => h.clock === (block.startHour + k) % 24);
    if (i >= 0) found.push(i);
  }
  return found;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Start clock hour of the cleanest run of `length` hours that avoids the
 * `occupied` positions and stays inside the allowed outing hours.
 */
export function bestWindow(
  hours: Hour[],
  length: number,
  occupied: ReadonlySet<number> = new Set(),
): { startClock: number; mean: number } | null {
  let best: { startClock: number; mean: number } | null = null;
  for (let s = 0; s + length <= hours.length; s++) {
    const slice = hours.slice(s, s + length);
    const allowed = slice.every(
      (h, k) =>
        !occupied.has(s + k) &&
        h.clock >= ASSUMPTIONS.earliestOuting &&
        h.clock <= ASSUMPTIONS.latestOuting,
    );
    if (!allowed) continue;
    const m = mean(slice.map((h) => h.aqi));
    if (!best || m < best.mean) best = { startClock: slice[0].clock, mean: m };
  }
  return best;
}

/** Moves each flexible block to the cleanest free window, never to a worse one. */
export function shiftToBest(
  hours: Hour[],
  blocks: OutdoorBlock[],
): OutdoorBlock[] {
  const occupied = new Set<number>();
  for (const b of blocks) {
    if (!b.flexible) indicesOf(hours, b).forEach((i) => occupied.add(i));
  }
  return blocks.map((b) => {
    const current = indicesOf(hours, b);
    if (!b.flexible) return b;
    const best = bestWindow(hours, b.hours, occupied);
    const currentMean = current.length
      ? mean(current.map((i) => hours[i].aqi))
      : Infinity;
    if (!best || best.mean >= currentMean) {
      current.forEach((i) => occupied.add(i));
      return b;
    }
    const moved = { ...b, startHour: best.startClock };
    indicesOf(hours, moved).forEach((i) => occupied.add(i));
    return moved;
  });
}

function peakIndices(hours: Hour[]): Set<number> {
  return new Set(
    hours
      .map((h, i) => ({ i, aqi: h.aqi }))
      .sort((a, b) => b.aqi - a.aqi || a.i - b.i)
      .slice(0, ASSUMPTIONS.peakHours)
      .map((x) => x.i),
  );
}

/**
 * Relative exposure index for the 24 hours, in AQI-hours.
 * Outdoor hours: AQI x breathing rate (x mask pass-through if worn).
 * Indoor hours: AQI x resting rate x indoor factor of the home.
 */
export function dayExposure(
  hours: Hour[],
  blocks: OutdoorBlock[],
  scenario: Scenario,
): number {
  const used = scenario.shift ? shiftToBest(hours, blocks) : blocks;
  const outdoor = new Map<number, Activity>();
  for (const b of used) {
    indicesOf(hours, b).forEach((i) => outdoor.set(i, b.activity));
  }
  const peak = peakIndices(hours);
  let total = 0;
  hours.forEach((h, i) => {
    const activity = outdoor.get(i);
    if (activity) {
      total +=
        h.aqi *
        ASSUMPTIONS.breathing[activity] *
        (scenario.mask ? ASSUMPTIONS.maskPassThrough : 1);
      return;
    }
    let factor: number = ASSUMPTIONS.indoorFactor.open;
    if (scenario.close && peak.has(i)) factor = ASSUMPTIONS.indoorFactor.closed;
    if (scenario.purifier) factor = Math.min(factor, ASSUMPTIONS.indoorFactor.purifier);
    total += h.aqi * ASSUMPTIONS.breathing.rest * factor;
  });
  return total;
}

export type Saving = { pct: number; low: number; high: number };

/** Percent of the baseline index saved, with the +/- uncertainty range. */
export function saving(baseline: number, scenario: number): Saving {
  if (baseline <= 0) return { pct: 0, low: 0, high: 0 };
  const pct = Math.max(0, ((baseline - scenario) / baseline) * 100);
  return {
    pct,
    low: pct * (1 - ASSUMPTIONS.uncertainty),
    high: pct * (1 + ASSUMPTIONS.uncertainty),
  };
}

/** Each swap on its own against the normal day, so savings are never double counted. */
export function swapSavings(
  hours: Hour[],
  blocks: OutdoorBlock[],
): Record<SwapId, Saving> {
  const base = dayExposure(hours, blocks, NO_SWAPS);
  const only = (id: SwapId) =>
    saving(base, dayExposure(hours, blocks, { ...NO_SWAPS, [id]: true }));
  return {
    shift: only("shift"),
    close: only("close"),
    purifier: only("purifier"),
    mask: only("mask"),
  };
}

export type Verdict = "go" | "limit" | "avoid";

/**
 * Simple go/limit/avoid sign for an outdoor hour. Sensitive groups use the
 * stricter US EPA thresholds (50 and 100); everyone else uses 100 and 150.
 */
export function verdictFor(aqi: number, sensitive: boolean): Verdict {
  const [limit, avoid] = sensitive ? [50, 100] : [100, 150];
  if (aqi <= limit) return "go";
  return aqi <= avoid ? "limit" : "avoid";
}

/** Formats a saving as a rounded range such as "12-20%". */
export function formatRange(s: Saving): string {
  const lo = Math.round(s.low);
  const hi = Math.round(s.high);
  return lo === hi ? `${lo}%` : `${lo}\u2013${hi}%`;
}
