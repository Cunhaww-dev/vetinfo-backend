import { ConsoleEmailSender } from './console-email-sender.ts'
import type { EmailSender } from './email-sender.ts'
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

// O endereço do front. Os links dos e-mails abrem telas dele.
export const frontendUrl = (
  process.env.FRONTEND_URL ?? 'http://localhost:5173'
).replace(/\/$/, '')
