import { z } from "zod"

export const todoDraftSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  priorityCode: z.enum(["P1", "P2", "P3"]).optional(),
})

export type TodoDraft = z.infer<typeof todoDraftSchema>
