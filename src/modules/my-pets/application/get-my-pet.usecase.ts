import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'

// O pet de outro tutor responde 404, como se não existisse
export class GetMyPet {
  constructor(private readonly patients: PatientRepository) {}

  async execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, Patient>> {
    const pet = await this.patients.findOwnedBy(input.patientId, input.userId)
    if (!pet) return left(new PatientNotFound(input.patientId))
    return right(pet)
  }
}
