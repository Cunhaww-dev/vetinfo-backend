// A porta do envio de e-mail. O resto do app não sabe se quem envia é o
// Resend ou o terminal.
export type Email = {
  to: string
  subject: string
  html: string
  text: string
}

export interface EmailSender {
  send(email: Email): Promise<void>
}
