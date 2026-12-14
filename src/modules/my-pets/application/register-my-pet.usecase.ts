import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { BreedNotFound } from '../../patients/domain/errors/breed-not-found.ts'
import {
  Patient,
  type PatientSex,
} from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'

type RegisterMyPetInput = {
  userId: string
  breedId: string
  name: string
  sex: PatientSex
  neutered?: boolean | undefined
  coatColor?: string | null | undefined
  birthDate: Date
}

// O tutor cadastra o próprio pet e já é o dono. Nenhum vet vê o pet
// até o tutor dar o acesso (QR code na clínica).
export class RegisterMyPet {
  constructor(private readonly patients: PatientRepository) {}

  async execute(
    input: RegisterMyPetInput,
  ): Promise<Either<DomainError, Patient>> {
    const breed = await this.patients.findBreed(input.breedId)
    if (!breed) return left(new BreedNotFound(input.breedId))

    const result = Patient.create({ ...input, breed, ownerId: input.userId })
    if (result.isLeft()) return left(result.value)

    await this.patients.create(result.value)
    return right(result.value)
  }
}
