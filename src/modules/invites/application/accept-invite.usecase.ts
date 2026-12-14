import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { WrongAccountType } from '../../../shared/errors/wrong-account-type.ts'
import type { AccountType } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { InviteNotAvailable } from '../domain/errors/invite-not-available.ts'
import { InviteNotFound } from '../domain/errors/invite-not-found.ts'
import { sameEmail } from '../../../shared/email/mask-email.ts'
import { InviteConfirmationRequired } from '../domain/errors/invite-confirmation-required.ts'
import { InviteEmailMismatch } from '../domain/errors/invite-email-mismatch.ts'
import { PatientAlreadyOwned } from '../domain/errors/patient-already-owned.ts'
import { hashInviteCode } from '../domain/invite-code.ts'
import type { InviteKind } from '../domain/invite-entity.ts'
import type { InviteRepository } from '../domain/invite-repository.ts'

type AcceptInviteInput = {
  code: string
  userId: string
  userType: AccountType
  userEmail: string
  // O tutor marcou "este pet é meu" e aceitou o acesso do vet
  confirmed: boolean
}

// Quem pode aceitar cada tipo de convite
const ACCEPTED_BY: Record<InviteKind, AccountType> = {
  owner: 'guardian', // o tutor vira o dono do pet
  vet: 'professional', // o vet ganha acesso ao pet
}

export type AcceptedInvite = { kind: InviteKind; patientId: string }

export class AcceptInvite {
  constructor(private readonly invites: InviteRepository) {}

  async execute(
    input: AcceptInviteInput,
  ): Promise<Either<DomainError, AcceptedInvite>> {
    const found = await this.invites.findByCodeHash(hashInviteCode(input.code))
    if (!found) return left(new InviteNotFound())

    const { invite, patient } = found
    const status = invite.status()
    if (status !== 'open') return left(new InviteNotAvailable(status))

    if (input.userType !== ACCEPTED_BY[invite.kind])
      return left(new WrongAccountType())

    const accepted = { kind: invite.kind, patientId: patient.id }

    if (invite.kind === 'owner') {
      if (patient.ownerId === input.userId) return right(accepted) // já é dele
      if (patient.ownerId) return left(new PatientAlreadyOwned())
      // Só o tutor que o vet cadastrou. O e-mail da conta já é verificado.
      if (
        !patient.guardian ||
        !sameEmail(patient.guardian.email, input.userEmail)
      )
        return left(new InviteEmailMismatch())
      if (!input.confirmed) return left(new InviteConfirmationRequired())

      // Dois pedidos ao mesmo tempo: só um passa. O outro vê o pet com dono.
      const done = await this.invites.acceptOwner(invite, input.userId)
      if (!done) return left(new PatientAlreadyOwned())
      return right(accepted)
    }

    const done = await this.invites.acceptVet(invite, input.userId)
    if (!done) return left(new InviteNotAvailable('used'))
    return right(accepted)
  }
}
