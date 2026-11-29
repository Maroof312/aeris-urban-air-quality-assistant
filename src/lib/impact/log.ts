/*
 * "My Impact" is a self-reported log of actions. It deliberately shows counts
 * and qualitative explanations only: AERIS has no verified basis for numeric
 * exposure or emission savings, so it does not invent any.
 */
export type ImpactKind = "exposure" | "emissions" | "indoor";

export type ImpactAction = {
  id: string;
  kind: ImpactKind;
  label: string;
  effect: string;
};

export const IMPACT_ACTIONS: readonly ImpactAction[] = [
  {
    id: "transit",
    kind: "emissions",
    label: "Used public transport or shared a ride",
    effect: "Can replace some private vehicle travel and its exhaust.",
  },
  {
    id: "walk-cycle",
    kind: "emissions",
    label: "Walked or cycled instead of driving",
    effect:
      "Avoids the exhaust from that trip. Check the AQI first: exertion raises how much air you inhale.",
  },
  {
    id: "combine-trips",
    kind: "emissions",
    label: "Combined or skipped a vehicle trip",
    effect: "Can reduce the distance driven.",
  },
  {
    id: "less-exertion",
    kind: "exposure",
    label: "Reduced hard outdoor exertion on a polluted day",
    effect: "Lighter activity means breathing in less polluted air.",
  },
  {
    id: "checked-aqi",
    kind: "exposure",
    label: "Checked current AQI before going out",
    effect:
      "Helps you plan with fresher information; the check alone does not lower exposure.",
  },
  {
    id: "exhaust",
    kind: "indoor",
    label: "Used a vented kitchen exhaust while cooking",
    effect: "Helps remove particles produced by cooking.",
  },
  {
    id: "no-combustion",
    kind: "indoor",
    label: "Avoided indoor smoke, incense or coils",
    effect: "Avoids adding particles and gases to indoor air.",
  },
  {
    id: "damp-dust",
    kind: "indoor",
    label: "Damp-dusted instead of dry sweeping",
    effect: "Stirs less settled dust back into the air.",
  },
];

export type ImpactEntry = { date: string; actionId: string };

export const IMPACT_STORAGE_KEY = "aeris-impact-log";

/** The viewer's local calendar day as YYYY-MM-DD. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Reads stored JSON defensively: anything malformed or unknown is dropped. */
export function parseLog(raw: string | null): ImpactEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (entry): entry is ImpactEntry =>
        typeof entry?.date === "string" &&
        IMPACT_ACTIONS.some((action) => action.id === entry.actionId),
    );
  } catch {
    return [];
  }
}

export function toggleEntry(
  log: ImpactEntry[],
  date: string,
  actionId: string,
): ImpactEntry[] {
  const matches = (e: ImpactEntry) =>
    e.date === date && e.actionId === actionId;
  return log.some(matches)
    ? log.filter((e) => !matches(e))
    : [...log, { date, actionId }];
}

/** Counts per kind over the 7 calendar days ending today. */
export function weeklySummary(
  log: ImpactEntry[],
  today: Date,
): Record<ImpactKind, number> {
  const days = new Set(
    Array.from({ length: 7 }, (_, back) =>
      localDay(
        new Date(today.getFullYear(), today.getMonth(), today.getDate() - back),
      ),
    ),
  );
  const totals: Record<ImpactKind, number> = {
    exposure: 0,
    emissions: 0,
    indoor: 0,
  };
  for (const entry of log) {
    const action = IMPACT_ACTIONS.find((a) => a.id === entry.actionId);
    if (action && days.has(entry.date)) totals[action.kind]++;
  }
  return totals;
}
