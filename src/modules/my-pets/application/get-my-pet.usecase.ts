import type { Either } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import { ownedPet } from './owned-pet.ts'

// O pet de outro tutor responde 404, como se não existisse
export class GetMyPet {
  constructor(private readonly patients: PatientRepository) {}

  execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, Patient>> {
    return ownedPet(this.patients, input)
  }
}
