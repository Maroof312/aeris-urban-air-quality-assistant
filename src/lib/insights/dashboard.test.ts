import { describe, expect, it } from "vitest";
import {
  adviceForBand,
  cpcbBandIndex,
  dispersion,
  dominantPollutant,
  outlook,
} from "./dashboard";
import type { PollutantName, PollutantReading } from "@/lib/types";

const reading = (value: number | null, unit = "µg/m³"): PollutantReading => ({
  value,
  unit,
  label: "x",
  reported: value !== null,
});

const pollutants = (
  over: Partial<Record<PollutantName, PollutantReading>> = {},
): Record<PollutantName, PollutantReading> => ({
  pm2_5: reading(30),
  pm10: reading(45),
  no2: reading(10),
  so2: reading(5),
  o3: reading(20),
  co: reading(400),
  nh3: reading(1),
  ...over,
});

describe("dominantPollutant", () => {
  it("picks the pollutant furthest above its WHO guideline", () => {
    const c = dominantPollutant(pollutants());
    expect(c?.name).toBe("pm2_5");
    expect(c?.ratio).toBe(2);
  });

  it("skips missing values and non-concentration units", () => {
    const c = dominantPollutant(
      pollutants({ pm2_5: reading(null), pm10: reading(300, "AQI") }),
    );
    expect(c?.name).not.toBe("pm2_5");
    expect(c?.name).not.toBe("pm10");
  });

  it("returns null when nothing is comparable", () => {
    const none = Object.fromEntries(
      (
        ["pm2_5", "pm10", "no2", "so2", "o3", "co", "nh3"] as PollutantName[]
      ).map((k) => [k, reading(null)]),
    ) as Record<PollutantName, PollutantReading>;
    expect(dominantPollutant(none)).toBeNull();
  });
});

describe("dispersion", () => {
  const w = (windKph: number | null, humidity = 50, precipitationMm = 0) => ({
    windKph,
    humidity,
    precipitationMm,
  });

  it("needs a wind reading", () => {
    expect(dispersion(null)).toBeNull();
    expect(dispersion(w(null))).toBeNull();
  });

  it("flags calm air as trapping smog", () => {
    expect(dispersion(w(3))?.level).toBe("trapped");
    expect(dispersion(w(3, 80))?.title).toMatch(/damp/);
  });

  it("treats wind and rain as clearing", () => {
    expect(dispersion(w(20))?.level).toBe("clearing");
    expect(dispersion(w(3, 50, 2))?.level).toBe("clearing");
  });

  it("calls moderate wind mixed", () => {
    expect(dispersion(w(10))?.level).toBe("mixed");
  });
});

describe("outlook", () => {
  const f = (values: Array<number | null>) =>
    values.map((usAqi, i) => ({ time: `2026-11-29T${i}:00`, usAqi }));

  it("needs seven complete hours", () => {
    expect(outlook(undefined)).toBeNull();
    expect(outlook(f([100, 100]))).toBeNull();
    expect(outlook(f([100, 100, 100, null, 100, 100, 100]))).toBeNull();
  });

  it("detects worsening, improving and steady air", () => {
    expect(outlook(f([100, 130, 130, 130, 130, 130, 130]))?.direction).toBe(
      "worse",
    );
    expect(outlook(f([100, 70, 70, 70, 70, 70, 70]))?.direction).toBe("better");
    expect(outlook(f([100, 105, 105, 105, 105, 105, 105]))?.direction).toBe(
      "steady",
    );
  });
});

describe("bands and advice", () => {
  it("maps CPCB values to bands", () => {
    expect([50, 100, 200, 300, 400, 401].map(cpcbBandIndex)).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);
  });

  it("always returns four actions and escalates with the band", () => {
    expect(adviceForBand(0)).toHaveLength(4);
    expect(adviceForBand(0).every((a) => a.state === "ok")).toBe(true);
    expect(adviceForBand(4).filter((a) => a.state === "act")).toHaveLength(4);
  });

  it("clamps out-of-range bands", () => {
    expect(adviceForBand(-3)[0].state).toBe("ok");
    expect(adviceForBand(99)[0].state).toBe("act");
  });
});
