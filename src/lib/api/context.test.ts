import { describe, expect, it } from "vitest";
import { buildDeterministicContext, findLowerWindow } from "./context";
import type { NormalizedAQI, WeatherData } from "@/lib/types";

const series = (...values: Array<number | null>) =>
  values.map((usAqi, hour) => ({ time: `hour-${hour}`, usAqi }));

describe("lower-pollution window", () => {
  it("needs 3 lower hours in a row", () => {
    expect(
      findLowerWindow(series(150, 160, 90, 160, 90, 90, 160), 150),
    ).toBeNull();
    expect(findLowerWindow(series(150, 160, 90, 90, 90), 150)).toBe(2);
  });

  it("can start next hour and ignores the current hour", () => {
    expect(findLowerWindow(series(150, 90, 90, 90), 150)).toBe(1);
    expect(findLowerWindow(series(90, 90, 90), 150)).toBeNull();
  });

  it("treats a missing hour as breaking the run", () => {
    expect(findLowerWindow(series(150, 90, 90, null, 90, 90), 150)).toBeNull();
  });

  it("does not count hours equal to the current AQI", () => {
    expect(findLowerWindow(series(150, 150, 150, 150), 150)).toBeNull();
  });
});

describe("deterministic context", () => {
  const aqi = {
    value: 210,
    category: "Very Unhealthy",
    stale: false,
    forecast: series(210, 90, 90, 90),
    source: "open-meteo",
    measuredAt: null,
  } as unknown as NormalizedAQI;
  const weather = {} as WeatherData;

  it("applies the exercise and window rules", () => {
    const facts = buildDeterministicContext(aqi, weather);
    expect(facts.outdoorExerciseDiscouraged).toBe(true);
    expect(facts.windowsShouldStayShut).toBe(true);
    expect(facts.lowerPollutionWindow).toContain("about 1 hour");
  });

  it("offers no window on stale data", () => {
    expect(
      buildDeterministicContext({ ...aqi, stale: true }, weather)
        .lowerPollutionWindow,
    ).toBeNull();
  });
});
