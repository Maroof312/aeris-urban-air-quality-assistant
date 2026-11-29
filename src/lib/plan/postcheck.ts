import type { Plan } from "./schema";

export function postCheckPlan(
  plan: Plan,
  stale: boolean,
  exerciseDiscouraged: boolean,
): Plan {
  return {
    ...plan,
    items: plan.items.filter((item) => {
      const text = `${item.title} ${item.action} ${item.why}`.toLowerCase();
      const outdoor =
        /(run|jog|cycle|cycling|outdoor workout|exercise outside|go outside|walk outside|good time to go out)/.test(
          text,
        );
      return !(outdoor && (stale || exerciseDiscouraged));
    }),
  };
}
