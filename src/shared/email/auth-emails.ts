import type { Email } from './email-sender.ts'

const BRAND = '#00A76F'

// O nome vem do cadastro: escapa para não virar HTML dentro do e-mail
export const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

// Só caminho do próprio front ("/convite/ABC"). "//site.com" e "https://..."
// ficam de fora: o link do e-mail nunca leva para outro site.
// O "/" é o padrão da lib: o front já vai para o início sem ele.
export const safeNextPath = (value: string | null | undefined) =>
  value && value !== '/' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : null

// Sem nome (o pedido de acesso vai para um e-mail sem conta), só "Olá!"
const greeting = (name: string) => (name ? `Oi, ${firstName(name)}!` : 'Olá!')

export type Layout = {
  name: string
  title: string
  intro: string
  button: string
  link: string
  outro: string
}

export function layout({ name, title, intro, button, link, outro }: Layout) {
  const html = `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#F4F6F8;font-family:Arial,Helvetica,sans-serif;color:#1C252E">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:16px;padding:32px">
        <tr><td>
          <p style="margin:0 0 24px;font-size:20px;font-weight:bold;color:${BRAND}">VetInfo</p>
          <h1 style="margin:0 0 12px;font-size:22px">${escapeHtml(title)}</h1>
          <p style="margin:0 0 8px;font-size:15px;line-height:1.5">${escapeHtml(greeting(name))}</p>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.5">${intro}</p>
          <p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:${BRAND};color:#FFFFFF;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:8px">${button}</a></p>
          <p style="margin:0 0 8px;font-size:13px;color:#637381;line-height:1.5">${outro}</p>
          <p style="margin:0;font-size:12px;color:#919EAB;word-break:break-all">Se o botão não abrir, copie este link: ${link}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
  const text = `${greeting(name)}\n\n${intro}\n\n${button}: ${link}\n\n${outro}`
  return { html, text }
}

export function verifyEmail(input: {
  to: string
  name: string
  link: string
}): Email {
  return {
    to: input.to,
    subject: 'Confirme o seu e-mail no VetInfo',
    ...layout({
      name: input.name,
      title: 'Confirme o seu e-mail',
      intro:
        'Falta só um passo para usar o VetInfo. Clique no botão para confirmar que este e-mail é seu.',
      button: 'Confirmar e-mail',
      link: input.link,
      outro:
        'O link vale 1 hora. Se você não criou uma conta no VetInfo, ignore este e-mail.',
    }),
  }
}

export function resetPasswordEmail(input: {
  to: string
  name: string
  link: string
}): Email {
  return {
    to: input.to,
    subject: 'Trocar a senha do VetInfo',
    ...layout({
      name: input.name,
      title: 'Trocar a senha',
      intro:
        'Recebemos um pedido para trocar a senha da sua conta. Clique no botão para escolher a senha nova.',
      button: 'Escolher a senha nova',
      link: input.link,
      outro:
        'O link vale 1 hora e serve uma vez. Se você não pediu, ignore este e-mail: a senha atual continua valendo.',
    }),
  }
}
