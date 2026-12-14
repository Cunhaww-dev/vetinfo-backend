import type { Email, EmailSender } from './email-sender.ts'

type ResendConfig = {
  apiKey: string
  from: string
  replyTo?: string | undefined
}

// Chama a API do Resend por HTTPS. Sem SDK: é um POST só.
export class ResendEmailSender implements EmailSender {
  constructor(private readonly config: ResendConfig) {}

  async send(email: Email): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.config.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: this.config.from,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(this.config.replyTo ? { reply_to: this.config.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok)
      throw new Error(
        `Resend failed with ${response.status}: ${await response.text()}`,
      )
  }
}
