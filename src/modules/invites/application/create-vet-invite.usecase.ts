import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import { generateInviteCode, hashInviteCode } from '../domain/invite-code.ts'
import { PatientInvite } from '../domain/invite-entity.ts'
import type { InviteRepository } from '../domain/invite-repository.ts'
import type { CreatedInvite } from './create-owner-invite.usecase.ts'

// O tutor mostra o QR code na clínica, e o vet que ler ganha acesso ao pet.
// Vale 30 minutos e uma vez. O QR novo revoga o anterior.
export class CreateVetInvite {
  constructor(private readonly invites: InviteRepository) {}

  async execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, CreatedInvite>> {
    const patient = await this.invites.findPatientOfOwner(
      input.patientId,
      input.userId,
    )
    if (!patient) return left(new PatientNotFound(input.patientId))

    const code = generateInviteCode()
    const invite = PatientInvite.create({
      kind: 'vet',
      patientId: patient.id,
      createdById: input.userId,
      codeHash: hashInviteCode(code),
    })
    await this.invites.create(invite)

    return right({ invite, code })
  }
}
