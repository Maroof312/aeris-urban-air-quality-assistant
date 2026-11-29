import { describe, expect, it } from "vitest";
import { localDay, parseLog, toggleEntry, weeklySummary } from "./log";

describe("impact log", () => {
  it("ignores corrupt or unknown stored data", () => {
    expect(parseLog("{bad")).toEqual([]);
    expect(parseLog('[null,{"date":"2026-01-01","actionId":"nope"}]')).toEqual(
      [],
    );
  });

  it("toggles an entry on and off", () => {
    const once = toggleEntry([], "2026-01-01", "transit");
    expect(once).toHaveLength(1);
    expect(toggleEntry(once, "2026-01-01", "transit")).toEqual([]);
  });

  it("counts only the last 7 days", () => {
    const today = new Date(2026, 0, 10);
    const log = [
      { date: localDay(new Date(2026, 0, 4)), actionId: "transit" },
      { date: localDay(new Date(2026, 0, 3)), actionId: "transit" },
    ];
    expect(weeklySummary(log, today).emissions).toBe(1);
  });
});
