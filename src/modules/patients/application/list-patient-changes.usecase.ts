import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { PatientNotFound } from '../domain/errors/patient-not-found.ts'
import type { PatientChange } from '../domain/patient-change.ts'
import type { PatientRepository } from '../domain/patient-repository.ts'

type ListPatientChangesInput = { userId: string; patientId: string }

// Quem tem acesso ao pet vê todo o histórico, de todos os vets
export class ListPatientChanges {
  constructor(private readonly patients: PatientRepository) {}

  async execute(
    input: ListPatientChangesInput,
  ): Promise<Either<DomainError, PatientChange[]>> {
    const patient = await this.patients.findById(input.patientId, input.userId)
    if (!patient) return left(new PatientNotFound(input.patientId))

    return right(await this.patients.listChanges(patient.id))
  }
}
