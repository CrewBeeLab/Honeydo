import { z } from "zod"

export const agentCommandSchema = z.object({
  message: z.string().min(1),
  attachments: z.array(z.string()).default([]),
})

export type AgentCommand = z.infer<typeof agentCommandSchema>
