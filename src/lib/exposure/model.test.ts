import { describe, expect, it } from "vitest";
import {
  NO_SWAPS,
  PROFILES,
  bandIndex,
  bestWindow,
  buildHours,
  dayExposure,
  formatHour,
  formatRange,
  saving,
  shiftToBest,
  swapSavings,
  verdictFor,
  type Hour,
} from "./model";

/* A smoggy day: dirty nights and evening, cleanest around 1pm. */
const aqiByClock = [
  150, 155, 160, 165, 170, 165, 150, 140, 120, 100, 90, 80, 70, 60, 75, 100,
  130, 160, 180, 190, 180, 170, 160, 155,
];
const hours: Hour[] = aqiByClock.map((aqi, clock) => ({ clock, aqi }));
const adult = PROFILES[0].blocks;

type Point = { time: string; usAqi: number | null };

describe("buildHours", () => {
  const forecast = (n: number, start = 14): Point[] =>
    Array.from({ length: n }, (_, i) => ({
      time: `2026-11-29T${String((start + i) % 24).padStart(2, "0")}:00`,
      usAqi: 100,
    }));

  it("needs 24 consecutive valid hours", () => {
    expect(buildHours(undefined)).toBeNull();
    expect(buildHours(forecast(10))).toBeNull();
    expect(buildHours(forecast(30))).toHaveLength(24);
  });

  it("rejects a missing hour instead of treating it as zero", () => {
    const f = forecast(24);
    f[5] = { ...f[5], usAqi: null };
    expect(buildHours(f)).toBeNull();
  });

  it("reads the location's own clock hour from the timestamp", () => {
    expect(buildHours(forecast(24, 14))?.[0].clock).toBe(14);
  });
});

describe("helpers", () => {
  it("maps AQI to EPA bands", () => {
    expect([0, 50, 51, 100, 150, 200, 300, 301].map(bandIndex)).toEqual([
      0, 0, 1, 1, 2, 3, 4, 5,
    ]);
  });

  it("formats hours on a 12-hour clock", () => {
    expect([0, 9, 12, 13, 23].map(formatHour)).toEqual([
      "12am",
      "9am",
      "12pm",
      "1pm",
      "11pm",
    ]);
  });

  it("uses stricter go/limit/avoid thresholds for sensitive groups", () => {
    expect(verdictFor(80, false)).toBe("go");
    expect(verdictFor(80, true)).toBe("limit");
    expect(verdictFor(120, true)).toBe("avoid");
    expect(verdictFor(160, false)).toBe("avoid");
  });
});

describe("best window and shifting", () => {
  it("finds the cleanest daytime hour", () => {
    expect(bestWindow(hours, 1)?.startClock).toBe(13);
  });

  it("never moves an outing into the night", () => {
    const w = bestWindow(
      hours.map((h) => (h.clock < 6 ? { ...h, aqi: 1 } : h)),
      1,
    );
    expect(w?.startClock).toBe(13);
  });

  it("moves only flexible blocks", () => {
    const moved = shiftToBest(hours, adult);
    expect(moved[0].startHour).toBe(8);
    expect(moved[1].startHour).toBe(13);
  });

  it("does not move a block that is already in the best window", () => {
    const already = [{ ...adult[1], startHour: 13 }];
    expect(shiftToBest(hours, already)[0].startHour).toBe(13);
  });
});

describe("exposure and savings", () => {
  const base = dayExposure(hours, adult, NO_SWAPS);

  it("each swap lowers exposure", () => {
    const s = swapSavings(hours, adult);
    for (const id of ["shift", "close", "purifier", "mask"] as const) {
      expect(s[id].pct).toBeGreaterThan(0);
    }
  });

  it("a purifier saves more than closing windows alone", () => {
    const s = swapSavings(hours, adult);
    expect(s.purifier.pct).toBeGreaterThan(s.close.pct);
  });

  it("combined swaps save more than any single swap", () => {
    const all = dayExposure(hours, adult, {
      shift: true,
      close: true,
      purifier: true,
      mask: true,
    });
    const best = Math.max(
      ...Object.values(swapSavings(hours, adult)).map((x) => x.pct),
    );
    expect(saving(base, all).pct).toBeGreaterThan(best);
  });

  it("is deterministic", () => {
    expect(dayExposure(hours, adult, NO_SWAPS)).toBe(base);
  });

  it("reports a +/-25% range and never a negative saving", () => {
    const s = saving(100, 60);
    expect(s.pct).toBe(40);
    expect(s.low).toBe(30);
    expect(s.high).toBe(50);
    expect(saving(100, 130).pct).toBe(0);
    expect(saving(0, 0).pct).toBe(0);
    expect(formatRange(s)).toBe("30\u201350%");
  });
});
