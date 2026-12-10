import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import { AccessNotFound } from '../domain/errors/access-not-found.ts'
import type { MyPetReader } from '../domain/my-pet-reader.ts'
import { ownedPet } from './owned-pet.ts'

// O tutor tira o acesso de um vet. O vet perde o pet, mas os atendimentos
// que ele escreveu continuam com ele (guarda do prontuário, CFMV).
export class RevokeMyPetAccess {
  constructor(
    private readonly patients: PatientRepository,
    private readonly reader: MyPetReader,
  ) {}

  async execute(input: {
    userId: string
    patientId: string
    accessId: string
  }): Promise<Either<DomainError, null>> {
    const pet = await ownedPet(this.patients, input)
    if (pet.isLeft()) return left(pet.value)

    const revoked = await this.reader.revokeAccess(pet.value.id, input.accessId)
    if (!revoked) return left(new AccessNotFound(input.accessId))
    return right(null)
  }
}
