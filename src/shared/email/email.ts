import { ConsoleEmailSender } from './console-email-sender.ts'
import type { Email, EmailSender } from './email-sender.ts'
import { ResendEmailSender } from './resend-email-sender.ts'

// Com a chave do Resend, envia de verdade. Sem ela, vai para o terminal.
function createEmailSender(): EmailSender {
  const { RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO } = process.env
  if (!RESEND_API_KEY) return new ConsoleEmailSender()
  if (!EMAIL_FROM)
    throw new Error('EMAIL_FROM environment variable is not set.')
  return new ResendEmailSender({
    apiKey: RESEND_API_KEY,
    from: EMAIL_FROM,
    replyTo: EMAIL_REPLY_TO,
  })
}

// Uma instância para o app todo. Ela nasce no primeiro envio, e não no import:
// assim o seed e os testes tiram a chave do process.env antes.
let instance: EmailSender | undefined
export const emailSender = (): EmailSender => (instance ??= createEmailSender())

// Sem await: a resposta não espera o Resend. Assim o tempo da resposta não
// mostra se o e-mail existe, e uma falha no envio não derruba o pedido.
export function deliver(email: Email) {
  emailSender()
    .send(email)
    .catch((error: unknown) => {
      console.error(
        '[email] falhou:',
        error instanceof Error ? error.message : error,
      )
    })
}

// O endereço do front. Os links dos e-mails abrem telas dele.
export const frontendUrl = (
  process.env.FRONTEND_URL ?? 'http://localhost:5173'
).replace(/\/$/, '')
