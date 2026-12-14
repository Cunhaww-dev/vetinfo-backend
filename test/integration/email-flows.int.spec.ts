import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ConsoleEmailSender } from '../../src/shared/email/console-email-sender.ts'
import { emailSender } from '../../src/shared/email/email.ts'
import { prisma } from '../../src/shared/prisma/client.ts'
import { startServer } from './http.ts'

// Confirmação de e-mail e "Esqueci minha senha". Sem a chave do Resend, o
// e-mail fica na memória (ConsoleEmailSender) e o teste lê o link dele.

let server: Awaited<ReturnType<typeof startServer>>
const sent = (emailSender() as ConsoleEmailSender).sent
const PASSWORD = 'password123'

// O envio não é esperado pela resposta (deliver sem await): espera o e-mail chegar
async function lastEmailTo(to: string) {
  for (let i = 0; i < 20; i++) {
    const email = sent.findLast((item) => item.to === to)
    if (email) return email
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error(`No email to ${to}`)
}

const linkOf = (text: string) => {
  const match = text.match(/http\S+/)
  if (!match) throw new Error('No link in the email')
  return new URL(match[0])
}

const register = (email: string, returnTo?: string) =>
  server.request('POST', '/users', {
    body: {
      name: 'Ana Souza',
      email,
      password: PASSWORD,
      type: 'guardian',
      ...(returnTo === undefined ? {} : { returnTo }),
    },
  })

const signIn = (email: string, password = PASSWORD) =>
  server.request('POST', '/api/auth/sign-in/email', {
    body: { email, password },
  })

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')
  expect(emailSender()).toBeInstanceOf(ConsoleEmailSender)
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')
  server = await startServer()
})

beforeEach(() => {
  sent.length = 0
})

afterAll(() => server.close())

describe('confirmação de e-mail', () => {
  it('o cadastro não entra e manda o link de confirmação', async () => {
    const response = await register('ana@test.com')
    expect(response.status).toBe(201)
    expect(response.cookie).toBe('')

    const email = await lastEmailTo('ana@test.com')
    expect(email.subject).toBe('Confirme o seu e-mail no VetInfo')
    expect(email.html).toContain('Oi, Ana!')
    const link = linkOf(email.text)
    expect(link.origin + link.pathname).toBe(
      'http://localhost:5173/verify-email',
    )
    expect(link.searchParams.get('token')).toBeTruthy()
    expect(link.searchParams.has('next')).toBe(false)
  })

  it('sem confirmar, o login dá 403 e manda outro link', async () => {
    const response = await signIn('ana@test.com')
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED')
    expect(response.cookie).toBe('')
    await lastEmailTo('ana@test.com')
  })

  it('o link confirma o e-mail e já entra', async () => {
    await signIn('ana@test.com')
    const token = linkOf(
      (await lastEmailTo('ana@test.com')).text,
    ).searchParams.get('token')

    const verify = await server.request(
      'GET',
      `/api/auth/verify-email?token=${token}`,
    )
    expect(verify.status).toBe(200)
    expect(verify.cookie).toContain('session_token')

    const me = await server.request('GET', '/users/me', {
      cookie: verify.cookie,
    })
    expect(me.status).toBe(200)
    expect((await signIn('ana@test.com')).status).toBe(200)
  })

  it('o link leva de volta ao convite (returnTo)', async () => {
    await register('bia@test.com', '/convite/K7MXQ2PA9R')
    const link = linkOf((await lastEmailTo('bia@test.com')).text)
    expect(link.searchParams.get('next')).toBe('/convite/K7MXQ2PA9R')
  })

  it('o returnTo não aceita outro site', async () => {
    for (const returnTo of ['//evil.com', 'https://evil.com', 'convite'])
      expect(
        (await register(`x-${returnTo.length}@test.com`, returnTo)).status,
      ).toBe(400)
  })

  it('o token errado não confirma', async () => {
    const verify = await server.request(
      'GET',
      '/api/auth/verify-email?token=errado',
    )
    expect(verify.status).toBe(401)
    expect(verify.cookie).toBe('')
  })
})

describe('esqueci minha senha', () => {
  const EMAIL = 'caio@test.com'
  let oldSession: string

  beforeAll(async () => {
    await register(EMAIL)
    await prisma.user.update({
      where: { email: EMAIL },
      data: { emailVerified: true },
    })
    oldSession = (await signIn(EMAIL)).cookie
  })

  it('o e-mail desconhecido responde igual e não manda nada', async () => {
    const response = await server.request(
      'POST',
      '/api/auth/request-password-reset',
      { body: { email: 'ninguem@test.com' } },
    )
    expect(response.status).toBe(200)
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(sent).toHaveLength(0)
  })

  it('o link troca a senha e derruba as sessões antigas', async () => {
    const request = await server.request(
      'POST',
      '/api/auth/request-password-reset',
      { body: { email: EMAIL } },
    )
    expect(request.status).toBe(200)

    const email = await lastEmailTo(EMAIL)
    expect(email.subject).toBe('Trocar a senha do VetInfo')
    const link = linkOf(email.text)
    expect(link.origin + link.pathname).toBe(
      'http://localhost:5173/reset-password',
    )

    const reset = await server.request('POST', '/api/auth/reset-password', {
      body: {
        token: link.searchParams.get('token'),
        newPassword: 'senha-nova-123',
      },
    })
    expect(reset.status).toBe(200)

    expect((await signIn(EMAIL)).status).toBe(401)
    expect((await signIn(EMAIL, 'senha-nova-123')).status).toBe(200)
    const old = await server.request('GET', '/users/me', { cookie: oldSession })
    expect(old.status).toBe(401)
  })

  it('o link serve uma vez', async () => {
    await server.request('POST', '/api/auth/request-password-reset', {
      body: { email: EMAIL },
    })
    const token = linkOf((await lastEmailTo(EMAIL)).text).searchParams.get(
      'token',
    )
    const body = { token, newPassword: 'outra-senha-123' }
    expect(
      (await server.request('POST', '/api/auth/reset-password', { body }))
        .status,
    ).toBe(200)
    expect(
      (await server.request('POST', '/api/auth/reset-password', { body }))
        .status,
    ).toBe(400)
  })
})
