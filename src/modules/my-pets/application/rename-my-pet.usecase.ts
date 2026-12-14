import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import { diffPatient } from '../../patients/domain/patient-change.ts'
import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'

// O tutor só muda o nome. A mudança entra no histórico, com o nome do tutor.
export class RenameMyPet {
  constructor(private readonly patients: PatientRepository) {}

  async execute(input: {
    userId: string
    patientId: string
    name: string
  }): Promise<Either<DomainError, Patient>> {
    const pet = await this.patients.findOwnedBy(input.patientId, input.userId)
    if (!pet) return left(new PatientNotFound(input.patientId))

    const result = pet.update({ name: input.name })
    if (result.isLeft()) return left(result.value)

    await this.patients.update(result.value, {
      userId: input.userId,
      changes: diffPatient(pet, result.value),
    })
    return right(result.value)
  }
}
