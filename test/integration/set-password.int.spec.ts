import { beforeAll, describe, expect, it } from 'vitest'
import { auth } from '../../src/shared/auth/auth.ts'
import { prisma } from '../../src/shared/prisma/client.ts'
import { BetterAuthProvider } from '../../src/modules/users/infra/better-auth-provider.ts'

// Conta do Google cria a primeira senha e passa a entrar com e-mail e senha também

const BASE = process.env.BETTER_AUTH_URL ?? 'http://localhost:3334'
const EMAIL = 'google-password@test.com'

const signIn = (password: string) =>
  auth.handler(
    new Request(`${BASE}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BASE },
      body: JSON.stringify({ email: EMAIL, password }),
    }),
  )

let userId: string

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')

  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')
  const { internalAdapter } = await auth.$context
  const { user } = await internalAdapter.createOAuthUser(
    { name: 'Google User', email: EMAIL, emailVerified: true },
    { providerId: 'google', accountId: 'google-456' },
  )
  userId = user.id
})

describe('set the first password', () => {
  const provider = new BetterAuthProvider()

  it('a Google account has no password at first', async () => {
    expect((await signIn('new-password-1')).status).toBe(401)
  })

  it('creates the password, and then the email login works', async () => {
    const result = await provider.setPassword(userId, 'new-password-1')
    expect(result.isRight()).toBe(true)
    expect((await signIn('new-password-1')).status).toBe(200)
  })

  it('does not set it twice', async () => {
    const result = await provider.setPassword(userId, 'other-password-2')
    expect(result.value).toMatchObject({ code: 'PASSWORD_ALREADY_SET' })
    expect((await signIn('other-password-2')).status).toBe(401)
  })
})
