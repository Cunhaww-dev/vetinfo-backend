import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { app } from '../../src/app.ts'
import { auth } from '../../src/shared/auth/auth.ts'
import { prisma } from '../../src/shared/prisma/client.ts'

// Sobe o app numa porta livre e faz pedidos HTTP de verdade, com o cookie da sessão.
// Assim o teste passa pelos middlewares (login e tipo da conta), como o front.
export async function startServer() {
  const server: Server = await new Promise((resolve) => {
    const started = app.listen(0, () => resolve(started))
  })
  const { port } = server.address() as AddressInfo
  const base = `http://127.0.0.1:${port}`

  const request = async (
    method: string,
    path: string,
    options: { cookie?: string; body?: unknown } = {},
  ) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: process.env.BETTER_AUTH_URL ?? 'http://localhost:3334',
        ...(options.cookie ? { cookie: options.cookie } : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    const text = await response.text()
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      cookie: response.headers.get('set-cookie')?.split(';')[0] ?? '',
    }
  }

  return { request, close: () => server.close() }
}

// Cria a conta pela lib (sem o bloqueio do /sign-up/email), confirma o e-mail
// e devolve o cookie
export async function signUp(
  request: Awaited<ReturnType<typeof startServer>>['request'],
  user: {
    name: string
    email: string
    type: 'professional' | 'student' | 'guardian'
    crmv?: string | null
  },
) {
  const password = 'password123'
  const created = await auth.api.signUpEmail({
    body: { ...user, crmv: user.crmv ?? null, password },
  })
  // O login pede o e-mail confirmado. Aqui o teste confirma direto no banco.
  await prisma.user.update({
    where: { id: created.user.id },
    data: { emailVerified: true },
  })
  const signIn = await request('POST', '/api/auth/sign-in/email', {
    body: { email: user.email, password },
  })
  return { id: created.user.id, cookie: signIn.cookie }
}
