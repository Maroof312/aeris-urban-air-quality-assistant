import { z } from "zod";

export const PlanSchema = z.object({
  summary: z.string().max(500),
  items: z
    .array(
      z.object({
        title: z.string().max(100),
        when: z.string().max(100),
        action: z.string().max(350),
        why: z.string().max(350),
        impact: z.object({
          kind: z.enum(["exposure", "emissions", "indoor"]),
          explanation: z.string().max(300),
          estimate: z
            .object({
              value: z.number(),
              unit: z.string().max(30),
              assumption: z.string().max(250),
            })
            .optional(),
        }),
      }),
    )
    .max(8),
});
export type Plan = z.infer<typeof PlanSchema>;
