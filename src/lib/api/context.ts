import { exerciseDiscouraged } from "@/lib/aqi/us-epa";
import type { ForecastPoint, NormalizedAQI, WeatherData } from "@/lib/types";

const WINDOW_HOURS = 3;
const KEEP_WINDOWS_SHUT = ["Unhealthy", "Very Unhealthy", "Hazardous", "500+"];

/**
 * Finds the first run of 3 consecutive future hours that are all below the
 * current AQI. forecast[0] is the current hour, so the search starts at 1.
 * A missing hour breaks the run. Returns hours from now, or null.
 */
export function findLowerWindow(
  forecast: ForecastPoint[],
  currentAqi: number,
): number | null {
  let run = 0;
  for (let hour = 1; hour < forecast.length; hour++) {
    const value = forecast[hour].usAqi;
    run = value !== null && value < currentAqi ? run + 1 : 0;
    if (run === WINDOW_HOURS) return hour - WINDOW_HOURS + 1;
  }
  return null;
}

function describeLowerWindow(aqi: NormalizedAQI): string | null {
  if (aqi.stale || aqi.value === null) return null;
  const start = findLowerWindow(aqi.forecast ?? [], aqi.value);
  if (start === null) return null;
  const when = start === 1 ? "about 1 hour" : `about ${start} hours`;
  return `Modelled AQI may be lower than now for at least ${WINDOW_HOURS} hours in a row, starting in ${when}; re-check before acting.`;
}

/** Facts decided by rules, which the AI must not contradict. */
export function buildDeterministicContext(
  aqi: NormalizedAQI,
  weather: WeatherData,
) {
  return {
    category: aqi.category,
    aqi: aqi.value,
    stale: aqi.stale,
    outdoorExerciseDiscouraged: exerciseDiscouraged(aqi.category),
    windowsShouldStayShut:
      !!aqi.category && KEEP_WINDOWS_SHUT.includes(aqi.category),
    lowerPollutionWindow: describeLowerWindow(aqi),
    measuredAt: aqi.measuredAt,
    source: aqi.source,
    weather,
  };
}
