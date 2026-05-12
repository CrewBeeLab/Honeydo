import { z } from "zod"

export const docMetadataSchema = z.object({
  title: z.string().min(1),
  tags: z.array(z.string()).default([]),
})

export type DocMetadata = z.infer<typeof docMetadataSchema>
