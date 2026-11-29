import { describe, expect, it } from "vitest";
import { computeCpcb } from "./cpcb";

describe("CPCB band gaps", () => {
  it("does not drop a pollutant whose value falls between two bands", () => {
    // PM2.5 30.5 ug/m3 lies between the 0-30 and 31-60 bands. It must count as
    // the start of the next band (index 51), not vanish from the calculation.
    const result = computeCpcb({
      pm2_5: Array(24).fill(30.5),
      pm10: Array(24).fill(40),
      no2: Array(24).fill(10),
    });

    expect(result.value).toBe(51);
    expect(result.category).toBe("Satisfactory");
  });
});
