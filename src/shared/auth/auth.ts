import { randomUUID } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { prisma } from '../prisma/client.ts'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { lastLoginMethod } from 'better-auth/plugins'
import { importGooglePhoto } from '../../modules/users/infra/import-google-photo.ts'
import {
  resetPasswordEmail,
  safeNextPath,
  verifyEmail,
} from '../email/auth-emails.ts'
import { emailSender, frontendUrl } from '../email/email.ts'
import type { Email } from '../email/email-sender.ts'

type WithToken = { token?: unknown }

// Tira o token da sessão do corpo da resposta. O token já vai no cookie httpOnly,
// que o JS da página não lê. No corpo, um script de XSS conseguiria roubar o token.
function hideToken(body: unknown): unknown {
  if (Array.isArray(body)) return body.map(hideToken) // /list-sessions
  if (!body || typeof body !== 'object') return body

  const { token: _token, ...rest } = body as WithToken
  if ('session' in rest) rest.session = hideToken(rest.session) // /get-session
  return rest
}

// Sem await: a resposta não espera o Resend. Assim o tempo da resposta não
// mostra se o e-mail existe, e uma falha no envio não derruba o pedido.
function deliver(email: Email) {
  emailSender()
    .send(email)
    .catch((error: unknown) => {
      console.error(
        '[email] falhou:',
        error instanceof Error ? error.message : error,
      )
    })
}

const ROUTES_WITH_TOKEN = ['/sign-in/email', '/get-session', '/list-sessions']

const BLOCKED_ROUTES = ['/sign-up/email', '/update-user']

// O Google só liga com as 2 variáveis no .env. Sem elas (CI, testes), o login
// com e-mail e senha continua igual e a rota do Google responde erro.
const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env
const google =
  GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: GOOGLE_CLIENT_ID,
          clientSecret: GOOGLE_CLIENT_SECRET,
          // Sempre mostra a escolha de conta: quem tem 2 Gmails escolhe qual usar
          prompt: 'select_account' as const,
        },
      }
    : undefined

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }), // A lib usa o nosso client, acha a table pelo nome do model

  emailAndPassword: {
    enabled: true,
    // Sem e-mail confirmado, o login responde 403 EMAIL_NOT_VERIFIED
    requireEmailVerification: true,
    // A senha nova derruba as outras sessões: quem roubou a senha perde o acesso
    revokeSessionsOnPasswordReset: true,
    // O link abre a tela do front, que manda o token e a senha nova para a lib.
    // Serve também para a conta do Google sem senha: a lib cria a senha.
    sendResetPassword: async ({ user, token }) =>
      deliver(
        resetPasswordEmail({
          to: user.email,
          name: user.name,
          link: `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`,
        }),
      ),
  },

  emailVerification: {
    // No cadastro e em cada login sem e-mail confirmado, vai um link novo
    sendOnSignUp: true,
    sendOnSignIn: true,
    // Confirmou o e-mail: já entra, sem digitar a senha de novo
    autoSignInAfterVerification: true,
    // O link abre a tela do front. O "next" leva para onde a pessoa estava,
    // por exemplo o convite do tutor, mesmo se o e-mail abrir em outra aba.
    sendVerificationEmail: async ({ user, url, token }) => {
      const next = safeNextPath(new URL(url).searchParams.get('callbackURL'))
      const link = new URL(`${frontendUrl}/verify-email`)
      link.searchParams.set('token', token)
      if (next) link.searchParams.set('next', next)
      deliver(verifyEmail({ to: user.email, name: user.name, link: link.href }))
    },
  },

  socialProviders: google,

  // Grava num cookie (não httpOnly, 30 dias) como a pessoa entrou da última vez:
  // "email" ou "google". O front lê e mostra o badge "Último usado".
  plugins: [lastLoginMethod()],

  user: {
    additionalFields: {
      // Ensinando pra lib as nossas colunas.
      // O padrão vale só para o Google, que não manda o tipo. O cadastro com
      // senha (POST /users) sempre manda o que a pessoa escolheu no form.
      type: {
        type: ['professional', 'student', 'guardian'],
        required: true,
        defaultValue: 'student',
      },
      crmv: { type: 'string', required: false },
      crmvActivatedAt: { type: 'date', required: false },
      // input: false = ninguém manda pelo corpo. Quem preenche é o hook abaixo.
      typeConfirmedAt: { type: 'date', required: false, input: false },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Só o cadastro com senha (POST /users chama o /sign-up/email) escolhe o
        // tipo no form. O Google (/callback/google) nasce estudante sem confirmar,
        // e o primeiro acesso pergunta se tem CRMV.
        before: async (user, context) => {
          const chosen = context?.path === '/sign-up/email'
          return {
            data: { ...user, typeConfirmedAt: chosen ? new Date() : null },
          }
        },
      },
    },
  },

  hooks: {
    // Fecha 2 rotas da lib para chamadas HTTP:
    // - /sign-up/email: o cadastro passa por POST /users, que valida o CRMV na entity.
    // - /update-user: ela aceita os campos extras (type, crmv). Um estudante virava
    //   profissional com qualquer CRMV, e um CRMV validado podia ser trocado.
    //   A edição do perfil passa pelas rotas do módulo de usuários.
    before: createAuthMiddleware(async (ctx) => {
      if (BLOCKED_ROUTES.includes(ctx.path) && ctx.request) {
        throw new APIError('NOT_FOUND')
      }
    }),

    // Só nas chamadas HTTP. O ensureAuthenticated chama o getSession por dentro, sem request.
    after: createAuthMiddleware(async (ctx) => {
      // Conta nova do Google (ainda no primeiro acesso, sem foto): traz a foto dela.
      // Só aqui o usuário já está salvo no banco. Quem tirou a foto depois não recebe de novo.
      if (ctx.path.startsWith('/callback/')) {
        const user = ctx.context.newSession?.user as
          | { id: string; image?: string | null; typeConfirmedAt?: Date | null }
          | undefined
        const photoKey = user
          ? (
              await prisma.user.findUnique({
                where: { id: user.id },
                select: { photoKey: true },
              })
            )?.photoKey
          : undefined
        if (user?.image && !user.typeConfirmedAt && photoKey === null)
          await importGooglePhoto(user.id, user.image)
        return
      }

      if (!ctx.request || !ROUTES_WITH_TOKEN.includes(ctx.path)) return

      const body = ctx.context.returned
      if (body instanceof APIError) return

      // O ctx.json pede um objeto. O corpo dessas 3 rotas é objeto, lista ou null
      return ctx.json(hideToken(body) as Record<string, unknown> | null)
    }),
  },

  advanced: {
    database: { generateId: () => randomUUID() }, // UUID padrão
  },
})
