import { describe, expect, it } from "vitest";
import { familyBoard } from "./family";
import type { Hour } from "../exposure/model";

const make = (nowAqi: number, rest = 120): Hour[] =>
  Array.from({ length: 24 }, (_, i) => ({
    clock: (14 + i) % 24,
    aqi: i === 0 ? nowAqi : rest,
  }));

describe("familyBoard", () => {
  it("returns nothing without a forecast, so nothing is guessed", () => {
    expect(familyBoard(null)).toEqual([]);
    expect(familyBoard([])).toEqual([]);
  });

  it("uses stricter limits for children and elders", () => {
    const rows = familyBoard(make(80, 80));
    const by = Object.fromEntries(rows.map((r) => [r.id, r.verdict]));
    expect(by.adult).toBe("go");
    expect(by.worker).toBe("go");
    expect(by.child).toBe("limit");
    expect(by.elder).toBe("limit");
  });

  it("marks everyone to avoid on a hazardous hour", () => {
    const rows = familyBoard(make(260, 260));
    expect(rows.every((r) => r.verdict === "avoid")).toBe(true);
  });

  it("suggests the cleanest allowed hour only when it beats now", () => {
    const hours = make(180, 150);
    hours[20] = { clock: hours[20].clock, aqi: 40 };
    const adult = familyBoard(hours).find((r) => r.id === "adult");
    expect(adult?.verdict).toBe("avoid");
    expect(adult?.bestClock).toBe(hours[20].clock);
    expect(adult?.bestVerdict).toBe("go");
  });

  it("gives no better hour when now is already the cleanest", () => {
    const rows = familyBoard(make(150, 150));
    expect(rows.every((r) => r.bestClock === null)).toBe(true);
  });
});
