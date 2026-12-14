import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import { GuardianEmailRequired } from '../domain/errors/guardian-email-required.ts'
import { PatientAlreadyOwned } from '../domain/errors/patient-already-owned.ts'
import { generateInviteCode, hashInviteCode } from '../domain/invite-code.ts'
import { PatientInvite } from '../domain/invite-entity.ts'
import type { InviteRepository } from '../domain/invite-repository.ts'

type CreateOwnerInviteInput = { userId: string; patientId: string }

// O código aberto só sai aqui, uma vez. O banco guarda o hash.
// sentTo = o e-mail do tutor que recebeu o convite (só no convite de dono).
export type CreatedInvite = {
  invite: PatientInvite
  code: string
  sentTo?: string
}

export type OwnerInviteMail = {
  to: string
  guardianName: string
  petName: string
  vetName: string
  code: string
}

// O vet convida o tutor para criar a conta e ser o dono do pet.
// Qualquer vet com acesso convida. O convite novo revoga o anterior.
// O convite vai para o e-mail do tutor cadastrado: só esse e-mail aceita.
export class CreateOwnerInvite {
  constructor(
    private readonly invites: InviteRepository,
    private readonly sendMail: (mail: OwnerInviteMail) => void,
  ) {}

  async execute(
    input: CreateOwnerInviteInput,
  ): Promise<Either<DomainError, CreatedInvite>> {
    const patient = await this.invites.findPatientForVet(
      input.patientId,
      input.userId,
    )
    if (!patient) return left(new PatientNotFound(input.patientId))
    if (patient.ownerId) return left(new PatientAlreadyOwned())
    if (!patient.guardian) return left(new GuardianEmailRequired())

    const code = generateInviteCode()
    const invite = PatientInvite.create({
      kind: 'owner',
      patientId: patient.id,
      createdById: input.userId,
      codeHash: hashInviteCode(code),
    })
    await this.invites.create(invite)

    const vet = await this.invites.findInviter(input.userId)
    this.sendMail({
      to: patient.guardian.email,
      guardianName: patient.guardian.name,
      petName: patient.name,
      vetName: vet.name,
      code,
    })

    return right({ invite, code, sentTo: patient.guardian.email })
  }
}
