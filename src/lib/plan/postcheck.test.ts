import { describe, it, expect } from "vitest";
import { postCheckPlan } from "./postcheck";
const plan = {
  summary: "x",
  items: [
    {
      title: "Jog",
      when: "now",
      action: "Go for a run outside",
      why: "x",
      impact: { kind: "exposure" as const, explanation: "x" },
    },
    {
      title: "Indoor",
      when: "now",
      action: "Stay indoors",
      why: "x",
      impact: { kind: "indoor" as const, explanation: "x" },
    },
  ],
};
describe("plan post-check", () =>
  it("removes outdoor exercise when stale", () =>
    expect(postCheckPlan(plan, true, false).items).toHaveLength(1)));
