import { describe, expect, it } from "vitest";
import { estimateUsAqiFromPm25 } from "./pm25-estimate";

describe("map PM2.5 estimate", () => {
  it.each([
    [0, 0],
    [9, 50],
    [9.05, 50],
    [9.1, 51],
    [35.4, 100],
    [35.45, 100],
    [35.5, 101],
    [55.5, 151],
    [125.5, 201],
    [225.5, 301],
    [999, 500],
  ])("PM2.5 %s => %s", (pm25, aqi) =>
    expect(estimateUsAqiFromPm25(pm25).aqi).toBe(aqi),
  );
});
