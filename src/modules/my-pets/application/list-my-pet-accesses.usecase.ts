import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import type { MyPetReader, PetAccess } from '../domain/my-pet-reader.ts'
import { ownedPet } from './owned-pet.ts'

// O tutor vê todos os vets com acesso ao pet, e quem deu cada acesso
export class ListMyPetAccesses {
  constructor(
    private readonly patients: PatientRepository,
    private readonly reader: MyPetReader,
  ) {}

  async execute(input: {
    userId: string
    patientId: string
  }): Promise<Either<DomainError, PetAccess[]>> {
    const pet = await ownedPet(this.patients, input)
    if (pet.isLeft()) return left(pet.value)
    return right(await this.reader.listAccesses(pet.value.id))
  }
}
