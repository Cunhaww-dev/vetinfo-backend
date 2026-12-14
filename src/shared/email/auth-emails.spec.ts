import { describe, expect, it } from 'vitest'
import { safeNextPath, verifyEmail } from './auth-emails.ts'

describe('safeNextPath', () => {
  it('aceita só caminho do próprio front', () => {
    expect(safeNextPath('/convite/K7MXQ2PA9R')).toBe('/convite/K7MXQ2PA9R')
    expect(safeNextPath('/')).toBeNull()
    expect(safeNextPath('//evil.com')).toBeNull()
    expect(safeNextPath('https://evil.com')).toBeNull()
    expect(safeNextPath(null)).toBeNull()
  })
})

describe('verifyEmail', () => {
  it('escapa o nome no HTML', () => {
    const email = verifyEmail({
      to: 'a@test.com',
      name: '<b>Ana</b> Souza',
      link: 'http://localhost:5173/verify-email?token=x',
    })
    expect(email.html).toContain('Oi, &lt;b&gt;Ana&lt;/b&gt;!')
    expect(email.html).not.toContain('<b>Ana</b>')
    expect(email.text).toContain('http://localhost:5173/verify-email?token=x')
  })
})
