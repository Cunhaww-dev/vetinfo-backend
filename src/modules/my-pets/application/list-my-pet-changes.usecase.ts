import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { PatientChange } from '../../patients/domain/patient-change.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import { ownedPet } from './owned-pet.ts'

// O tutor também vê quem mudou os dados do pet
export class ListMyPetChanges {
  constructor(private readonly patients: PatientRepository) {}

  async execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, PatientChange[]>> {
    const pet = await ownedPet(this.patients, input)
    if (pet.isLeft()) return left(pet.value)
    return right(await this.patients.listChanges(pet.value.id))
  }
}
