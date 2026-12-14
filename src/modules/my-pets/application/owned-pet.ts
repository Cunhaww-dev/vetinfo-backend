import { type Either, left, right } from '../../../shared/either/either.ts'
import { PatientNotFound } from '../../patients/domain/errors/patient-not-found.ts'
import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'

// Toda rota do tutor começa aqui: o pet existe e é dele? Senão, 404.
export async function ownedPet(
  patients: PatientRepository,
  input: { userId: string; patientId: string },
): Promise<Either<PatientNotFound, Patient>> {
  const pet = await patients.findOwnedBy(input.patientId, input.userId)
  return pet ? right(pet) : left(new PatientNotFound(input.patientId))
}
