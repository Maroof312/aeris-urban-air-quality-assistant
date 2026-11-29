import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("location search", () => {
  it("sends the query parameter that the geocode route reads", () => {
    const client = readFileSync("src/components/location-search.tsx", "utf8");
    const route = readFileSync("src/app/api/geocode/route.ts", "utf8");
    expect(client).toContain("/api/geocode?q=");
    expect(route).toContain('searchParams.get("q")');
  });
});
