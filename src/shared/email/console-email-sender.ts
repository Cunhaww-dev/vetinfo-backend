import type { Email, EmailSender } from './email-sender.ts'

// Sem RESEND_API_KEY (local, CI): o e-mail aparece no terminal do back.
// Assim dá para testar o link sem mandar e-mail de verdade.
export class ConsoleEmailSender implements EmailSender {
  readonly sent: Email[] = []

  async send(email: Email): Promise<void> {
    this.sent.push(email)
    if (process.env.NODE_ENV === 'test') return
    console.log(`\n[email] para ${email.to}: ${email.subject}\n${email.text}\n`)
  }
}
