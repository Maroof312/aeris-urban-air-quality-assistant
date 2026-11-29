import { describe, it, expect } from "vitest";
import { usEpaCategory } from "./us-epa";
describe("US EPA boundaries", () => {
  it.each([
    [50, "Good"],
    [51, "Moderate"],
    [100, "Moderate"],
    [101, "Unhealthy for Sensitive Groups"],
    [150, "Unhealthy for Sensitive Groups"],
    [151, "Unhealthy"],
    [200, "Unhealthy"],
    [201, "Very Unhealthy"],
    [300, "Very Unhealthy"],
    [301, "Hazardous"],
    [500, "Hazardous"],
    [501, "500+"],
  ])("%s => %s", (v, c) => expect(usEpaCategory(v)).toBe(c));
});
