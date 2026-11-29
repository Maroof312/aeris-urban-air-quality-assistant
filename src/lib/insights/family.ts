/*
 * Family board: one go / keep it short / avoid sign per household member,
 * built only from the exposure model's profiles and thresholds. Plain rules,
 * so every line on screen can be explained and tested.
 */
import {
  PROFILES,
  bestWindow,
  formatHour,
  verdictFor,
  type Hour,
  type ProfileId,
  type Verdict,
} from "../exposure/model";

export type FamilyRow = {
  id: ProfileId;
  label: string;
  blurb: string;
  sensitive: boolean;
  verdict: Verdict;
  /** Clean-hour suggestion, or null when no allowed hour is better than now. */
  bestClock: number | null;
  bestVerdict: Verdict | null;
  line: string;
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  go: "Fine to go out",
  limit: "Keep it short",
  avoid: "Better indoors",
};

function lineFor(verdict: Verdict, bestClock: number | null): string {
  const later = bestClock === null ? "" : ` The cleanest hour is ${formatHour(bestClock)}.`;
  if (verdict === "go") return "Air is in a comfortable range for this person right now.";
  if (verdict === "limit") return `Short outings only, and skip hard exercise.${later}`;
  return `Stay in if you can; keep any trip brief and masked.${later}`;
}

/**
 * Rows for every profile. Needs the 24 modelled hours (current hour first);
 * returns an empty list when the forecast is missing so nothing is guessed.
 */
export function familyBoard(hours: Hour[] | null): FamilyRow[] {
  if (!hours || hours.length === 0) return [];
  const now = hours[0].aqi;
  const best = bestWindow(hours, 1);
  return PROFILES.map((p) => {
    const verdict = verdictFor(now, p.sensitive);
    const better = best && best.mean < now ? best : null;
    return {
      id: p.id,
      label: p.label,
      blurb: p.blurb,
      sensitive: p.sensitive,
      verdict,
      bestClock: verdict === "go" || !better ? null : better.startClock,
      bestVerdict: verdict === "go" || !better ? null : verdictFor(better.mean, p.sensitive),
      line: lineFor(verdict, verdict === "go" || !better ? null : better.startClock),
    };
  });
}
