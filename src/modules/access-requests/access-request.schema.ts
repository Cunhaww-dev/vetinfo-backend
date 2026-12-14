import { z } from 'zod'

export const requestAccessSchema = z
  .object({
    email: z.string().trim().max(200).pipe(z.email('Invalid email')),
    message: z.string().trim().max(500).nullish(),
  })
  .strict()

export const approveAccessRequestSchema = z
  .object({
    patientIds: z.array(z.uuid()).min(1, 'Choose at least one pet').max(50),
  })
  .strict()
