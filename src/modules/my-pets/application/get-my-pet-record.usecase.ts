import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import type { MyPetReader, PetRecord } from '../domain/my-pet-reader.ts'
import { ownedPet } from './owned-pet.ts'

// O resumo de cada atendimento, de todos os vets, para o tutor
export class GetMyPetRecord {
  constructor(
    private readonly patients: PatientRepository,
    private readonly reader: MyPetReader,
  ) {}

  async execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, PetRecord>> {
    const pet = await ownedPet(this.patients, input)
    if (pet.isLeft()) return left(pet.value)
    return right(await this.reader.record(pet.value.id))
  }
}
