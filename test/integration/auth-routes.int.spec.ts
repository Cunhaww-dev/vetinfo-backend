import { beforeAll, describe, expect, it } from 'vitest'
import { auth } from '../../src/shared/auth/auth.ts'
import { prisma } from '../../src/shared/prisma/client.ts'

// As rotas da lib que ficam fechadas por HTTP (BLOCKED_ROUTES em auth.ts).
// O teste chama o handler da lib com um Request de verdade, como o Express faz.

const BASE = process.env.BETTER_AUTH_URL ?? 'http://localhost:3334'
const EMAIL = 'student@test.com'
const PASSWORD = 'password123'

const post = (path: string, body: unknown, cookie?: string) =>
  auth.handler(
    new Request(`${BASE}/api/auth${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: BASE,
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
  )

beforeAll(async () => {
  // Trava de segurança: o TRUNCATE só roda no banco de teste
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')

  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')

  // Sem Request, a chamada é de dentro do back: o bloqueio não vale aqui
  await auth.api.signUpEmail({
    body: {
      name: 'Student',
      email: EMAIL,
      password: PASSWORD,
      type: 'student',
      crmv: null,
    },
  })
  // O login pede o e-mail confirmado
  await prisma.user.update({
    where: { email: EMAIL },
    data: { emailVerified: true },
  })
})

describe('blocked auth routes', () => {
  it('does not sign up by HTTP', async () => {
    const response = await post('/sign-up/email', {
      name: 'Other',
      email: 'other@test.com',
      password: PASSWORD,
      type: 'professional',
      crmv: 'SP12345',
    })

    expect(response.status).toBe(404)
  })

  it('does not let a student become professional by update-user', async () => {
    const signIn = await post('/sign-in/email', {
      email: EMAIL,
      password: PASSWORD,
    })
    expect(signIn.status).toBe(200)
    const cookie = signIn.headers.get('set-cookie')?.split(';')[0] ?? ''

    const response = await post(
      '/update-user',
      { type: 'professional', crmv: 'XX999' },
      cookie,
    )

    expect(response.status).toBe(404)
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: EMAIL },
    })
    expect(user.type).toBe('student')
    expect(user.crmv).toBeNull()
  })
})
