import { describe, expect, it } from "vitest";
import { HACKS, ROOMS, byCost, hacksFor, progress } from "./rooms";

describe("room playbook", () => {
  it("has unique ids and every room has at least one hack", () => {
    expect(new Set(HACKS.map((h) => h.id)).size).toBe(HACKS.length);
    for (const room of ROOMS) expect(hacksFor(room.id).length).toBeGreaterThan(0);
  });

  it("lists free hacks before purchases", () => {
    const costs = byCost(HACKS).map((h) => h.cost);
    const firstBuy = costs.indexOf("buy");
    expect(costs.slice(firstBuy).every((c) => c === "buy")).toBe(true);
    expect(costs[0]).toBe("free");
  });

  it("counts progress from ticked hacks and ignores unknown ids", () => {
    expect(progress(new Set())).toEqual({ done: 0, total: HACKS.length });
    expect(progress(new Set([HACKS[0].id, "nope"])).done).toBe(1);
  });

  it("flags a safety caution on the DIY fan hack", () => {
    expect(HACKS.find((h) => h.id === "clean-room")?.caution).toMatch(/unattended/);
  });
});
