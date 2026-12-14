import { beforeAll, describe, expect, it } from 'vitest'
import { auth } from '../../src/shared/auth/auth.ts'
import { prisma } from '../../src/shared/prisma/client.ts'

// O Google cria o usuário pelo createOAuthUser da lib, sem o tipo.
// Aqui chamamos o mesmo método, sem precisar do Google de verdade.
// Atenção: o callback do Google confere os campos obrigatórios antes (por isso
// o type tem defaultValue). Este teste não passa por essa conferência.

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')

  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')
})

describe('sign up with Google', () => {
  it('creates a student who still has to confirm the type', async () => {
    const { internalAdapter } = await auth.$context
    const created = await internalAdapter.createOAuthUser(
      { name: 'Google User', email: 'google@test.com', emailVerified: true },
      { providerId: 'google', accountId: 'google-123' },
    )

    const row = await prisma.user.findUniqueOrThrow({
      where: { id: created.user.id },
    })
    expect(row.type).toBe('student')
    expect(row.typeConfirmedAt).toBeNull()
  })

  it('a sign up with password already has the type confirmed', async () => {
    const { user } = await auth.api.signUpEmail({
      body: {
        name: 'Password User',
        email: 'password@test.com',
        password: 'password123',
        type: 'professional',
        crmv: 'SP12345',
      },
    })

    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    expect(row.type).toBe('professional')
    expect(row.typeConfirmedAt).not.toBeNull()
  })
})
