import { describe, expect, it } from 'vitest'
import { PatientInvite } from './invite-entity.ts'

const invite = (kind: 'owner' | 'vet') =>
  PatientInvite.create({
    kind,
    patientId: 'p1',
    createdById: 'u1',
    codeHash: 'hash',
  })

const MINUTE = 60 * 1000

describe('PatientInvite', () => {
  it('o convite do tutor vale 7 dias, e o QR do vet vale 30 minutos', () => {
    const owner = invite('owner')
    const vet = invite('vet')

    expect(owner.expiresAt.getTime() - owner.createdAt.getTime()).toBe(
      7 * 24 * 60 * MINUTE,
    )
    expect(vet.expiresAt.getTime() - vet.createdAt.getTime()).toBe(30 * MINUTE)
  })

  it('aberto, vencido, usado e revogado', () => {
    const open = invite('vet')
    expect(open.status()).toBe('open')
    expect(open.status(new Date(Date.now() + 31 * MINUTE))).toBe('expired')

    const props = {
      id: open.id,
      kind: open.kind,
      patientId: open.patientId,
      createdById: open.createdById,
      codeHash: open.codeHash,
      expiresAt: open.expiresAt,
      usedById: null,
      createdAt: open.createdAt,
    }
    expect(
      PatientInvite.restore({
        ...props,
        usedAt: new Date(),
        revokedAt: null,
      }).status(),
    ).toBe('used')
    expect(
      PatientInvite.restore({
        ...props,
        usedAt: null,
        revokedAt: new Date(),
      }).status(),
    ).toBe('revoked')
  })
})
