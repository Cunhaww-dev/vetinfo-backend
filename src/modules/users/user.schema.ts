import { z } from 'zod'

// Validação de borda: só responde "essa requisição está bem formada?".
// A regra de negócio (profissional exige CRMV) NÃO mora aqui, mora na entidade,
// senão ela só valeria para quem entra por HTTP.

export const registerUserSchema = z.object({
  name: z.string().trim().min(3, 'Name must have at least 3 characters'),
  email: z.email('Invalid email format'),
  password: z.string().min(8, 'Password must have at least 8 characters'),
  type: z.enum(['professional', 'student', 'guardian']),
  crmv: z.string().trim().nullish(),
  // A tela do front para voltar depois de confirmar o e-mail, por exemplo o
  // convite do tutor. Só caminho do próprio front: nunca outro site.
  returnTo: z
    .string()
    .max(200)
    .regex(/^\/(?!\/)/, 'returnTo must be a path like /convite/CODE')
    .nullish(),
})

// Primeiro acesso: com o CRMV vira profissional. Sem ele (null), segue estudante.
// guardian: true vira tutor, e o CRMV não conta.
export const confirmTypeSchema = z.object({
  crmv: z.string().trim().min(1, 'CRMV is required').nullable().default(null),
  guardian: z.boolean().default(false),
})

// Mesmo limite da lib (8 a 128): a senha nova passa pelo mesmo hash do cadastro
export const setPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'Password must have at least 8 characters')
    .max(128, 'Password must have at most 128 characters'),
})

export const activateCrmvSchema = z.object({
  crmv: z.string().trim().min(1, 'CRMV is required'),
})

// Campo de texto opcional: string (até max), null ou "" para apagar
const optionalText = (max: number) =>
  z.string().trim().max(max, `Must have at most ${max} characters`).nullish()

// Só a forma. O telefone (DDD) e a UF são regra da entidade.
// email, type e crmv não entram: o .strict() recusa a requisição que tentar mudar.
export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Name must have at least 3 characters')
      .max(100, 'Must have at most 100 characters')
      .optional(),
    phone: optionalText(20),
    clinic: optionalText(100),
    city: optionalText(80),
    state: optionalText(2),
    // Os slugs de SPECIALTIES. A lista e o limite são regra da entidade.
    specialties: z.array(z.string().trim()).max(25).optional(),
    bio: optionalText(500),
  })
  .strict()
