import { randomUUID } from 'node:crypto'

// owner = o vet convida o tutor para ser o dono do pet.
// vet = o tutor dá acesso ao pet para um vet (QR code na clínica).
export type InviteKind = 'owner' | 'vet'

export type InviteStatus = 'open' | 'used' | 'revoked' | 'expired'

// Quanto tempo o convite vale. O QR da clínica é lido na hora, então vence rápido.
const LIFETIME_MS: Record<InviteKind, number> = {
  owner: 7 * 24 * 60 * 60 * 1000, // 7 dias: o tutor cria a conta com calma
  vet: 30 * 60 * 1000, // 30 minutos
}

type InviteProps = {
  id: string
  kind: InviteKind
  patientId: string
  createdById: string
  codeHash: string
  expiresAt: Date
  usedAt: Date | null
  usedById: string | null
  revokedAt: Date | null
  createdAt: Date
}

type CreateInviteInput = Pick<
  InviteProps,
  'kind' | 'patientId' | 'createdById' | 'codeHash'
>

// Convite de uso único. Usar, revogar ou vencer fecha o convite para sempre.
export class PatientInvite {
  private constructor(private readonly props: InviteProps) {}

  static create(input: CreateInviteInput): PatientInvite {
    const now = new Date()
    return new PatientInvite({
      ...input,
      id: randomUUID(),
      expiresAt: new Date(now.getTime() + LIFETIME_MS[input.kind]),
      usedAt: null,
      usedById: null,
      revokedAt: null,
      createdAt: now,
    })
  }

  static restore(props: InviteProps): PatientInvite {
    return new PatientInvite(props)
  }

  get id() {
    return this.props.id
  }
  get kind() {
    return this.props.kind
  }
  get patientId() {
    return this.props.patientId
  }
  get createdById() {
    return this.props.createdById
  }
  get codeHash() {
    return this.props.codeHash
  }
  get expiresAt() {
    return this.props.expiresAt
  }
  get usedAt() {
    return this.props.usedAt
  }
  get usedById() {
    return this.props.usedById
  }
  get revokedAt() {
    return this.props.revokedAt
  }
  get createdAt() {
    return this.props.createdAt
  }

  status(now = new Date()): InviteStatus {
    if (this.props.usedAt) return 'used'
    if (this.props.revokedAt) return 'revoked'
    if (this.props.expiresAt.getTime() <= now.getTime()) return 'expired'
    return 'open'
  }
}
