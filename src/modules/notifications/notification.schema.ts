import { z } from 'zod'

export const markReadSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(100),
})
