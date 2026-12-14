// "marina.costa@exemplo.com" -> "ma***@exemplo.com". A tela do convite é
// pública: ela mostra para qual e-mail o convite foi, sem mostrar o e-mail todo.
export function maskEmail(email: string) {
  const [user = '', domain = ''] = email.split('@')
  return `${user.slice(0, 2)}***@${domain}`
}

// O mesmo e-mail com letras maiúsculas ou espaços conta como igual
export const sameEmail = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase()
