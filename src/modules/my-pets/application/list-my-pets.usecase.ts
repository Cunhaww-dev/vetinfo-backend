import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'

export class ListMyPets {
  constructor(private readonly patients: PatientRepository) {}

  execute(input: { userId: string }): Promise<Patient[]> {
    return this.patients.listOwnedBy(input.userId)
  }
}
