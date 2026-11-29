import { describe, expect, it } from "vitest";
import { computeCpcb, maxRollingAverage } from "./cpcb";

const hours = (n: number, value: number): Array<number | null> =>
  Array(n).fill(value);
const base = { pm2_5: hours(24, 10), pm10: hours(24, 20), no2: hours(24, 10) };

describe("CPCB averaging", () => {
  it("uses the highest 8-hour average, not the highest hour", () => {
    const o3 = [...hours(23, 0), 400];
    expect(maxRollingAverage(o3)).toBe(50);
    expect(computeCpcb({ ...base, o3 }).value).toBe(50);
  });

  it("applies the same rule to CO in mg/m3", () => {
    const co = [...hours(16, 0), ...hours(8, 2)];
    expect(computeCpcb({ ...base, co }).value).toBe(100);
  });

  it("only uses the last 24 hours", () => {
    const pm2_5 = [...hours(24, 500), ...hours(24, 10)];
    expect(computeCpcb({ ...base, pm2_5 }).value).toBe(20);
  });

  it("keeps clock positions when hours are missing", () => {
    const gappy = Array.from({ length: 24 }, (_, i) => (i % 2 ? null : 40));
    expect(maxRollingAverage(gappy)).toBeNull();
  });

  it("skips a pollutant with fewer than 16 valid hours", () => {
    const sparse = [...hours(15, 20), ...Array<null>(9).fill(null)];
    expect(
      computeCpcb({ pm2_5: sparse, pm10: base.pm10, no2: base.no2 }).value,
    ).toBeNull();
  });
});
