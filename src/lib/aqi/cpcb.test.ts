import { describe, it, expect } from "vitest";
import { computeCpcb, cpcbCoUgM3ToMgM3, cpcbCategory } from "./cpcb";
describe("CPCB", () => {
  it("converts CO ug/m3 to mg/m3", () =>
    expect(cpcbCoUgM3ToMgM3(1000)).toBe(1));
  it("requires 3 pollutants and PM", () =>
    expect(
      computeCpcb({ no2: Array(16).fill(20), o3: Array(16).fill(20) }).value,
    ).toBeNull());
  it("uses max pollutant sub-index", () => {
    const r = computeCpcb({
      pm2_5: Array(16).fill(30),
      pm10: Array(16).fill(100),
      no2: Array(16).fill(40),
    });
    expect(r.value).toBe(100);
  });
  it.each([
    [50, "Good"],
    [51, "Satisfactory"],
    [100, "Satisfactory"],
    [101, "Moderate"],
    [200, "Moderate"],
    [201, "Poor"],
    [300, "Poor"],
    [301, "Very Poor"],
    [400, "Very Poor"],
    [401, "Severe"],
  ])("%s => %s", (v, c) => expect(cpcbCategory(v)).toBe(c));
});
