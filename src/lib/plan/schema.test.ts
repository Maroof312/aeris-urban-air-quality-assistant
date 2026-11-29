import { describe, it, expect } from "vitest";
import { PlanSchema } from "./schema";
describe("plan schema", () =>
  it("rejects more than 8 items", () =>
    expect(() =>
      PlanSchema.parse({
        summary: "x",
        items: Array.from({ length: 9 }, () => ({
          title: "x",
          when: "x",
          action: "x",
          why: "x",
          impact: { kind: "indoor", explanation: "x" },
        })),
      }),
    ).toThrow()));
