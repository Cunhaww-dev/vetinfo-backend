import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import { PatientAlreadyOwned } from '../domain/errors/patient-already-owned.ts'
import { generateInviteCode, hashInviteCode } from '../domain/invite-code.ts'
import { PatientInvite } from '../domain/invite-entity.ts'
import type { InviteRepository } from '../domain/invite-repository.ts'

type CreateOwnerInviteInput = { userId: string; patientId: string }

// O código aberto só sai aqui, uma vez. O banco guarda o hash.
export type CreatedInvite = { invite: PatientInvite; code: string }

// O vet convida o tutor para criar a conta e ser o dono do pet.
// Qualquer vet com acesso convida. O convite novo revoga o anterior.
export class CreateOwnerInvite {
  constructor(private readonly invites: InviteRepository) {}

  async execute(
    input: CreateOwnerInviteInput,
  ): Promise<Either<DomainError, CreatedInvite>> {
    const patient = await this.invites.findPatientForVet(
      input.patientId,
      input.userId,
    )
    if (!patient) return left(new PatientNotFound(input.patientId))
    if (patient.ownerId) return left(new PatientAlreadyOwned())

    const code = generateInviteCode()
    const invite = PatientInvite.create({
      kind: 'owner',
      patientId: patient.id,
      createdById: input.userId,
      codeHash: hashInviteCode(code),
    })
    await this.invites.create(invite)

    return right({ invite, code })
  }
}
