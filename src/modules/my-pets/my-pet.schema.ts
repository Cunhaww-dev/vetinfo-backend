import { z } from 'zod'

// O tutor cadastra o básico. O resto (microchip, tutor da clínica) o vet completa.
export const registerMyPetSchema = z.object({
  breedId: z.string().trim().min(1, 'Breed is required'),
  name: z.string().trim().min(1, 'Name is required').max(60),
  sex: z.enum(['male', 'female']),
  neutered: z.boolean().optional(),
  coatColor: z.string().trim().max(60).nullish(),
  birthDate: z.iso.date('Birth date must be YYYY-MM-DD'),
})

// O tutor só muda o nome. Os outros dados são do vet (decisão de 08/12).
export const renameMyPetSchema = z
  .object({ name: z.string().trim().min(1, 'Name is required').max(60) })
  .strict()
