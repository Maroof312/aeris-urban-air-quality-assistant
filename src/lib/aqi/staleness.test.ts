import { describe, it, expect } from "vitest";
import { isStale } from "./staleness";
describe("staleness", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  it("is fresh under 3h", () =>
    expect(isStale("2026-01-01T10:01:00Z", now)).toBe(false));
  it("is stale over 3h", () =>
    expect(isStale("2026-01-01T08:59:59Z", now)).toBe(true));
  it("missing timestamp is stale", () => expect(isStale(null, now)).toBe(true));
});
