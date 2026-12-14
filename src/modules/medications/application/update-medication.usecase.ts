import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { NotTheAuthor } from '../../../shared/errors/not-the-author.ts'
import { VisitFinished } from '../../visits/domain/errors/visit-finished.ts'
import { MedicationNotFound } from '../domain/errors/medication-not-found.ts'
import type {
  Medication,
  UpdateMedicationInput as MedicationChanges,
} from '../domain/medication-entity.ts'
import type { MedicationRepository } from '../domain/medication-repository.ts'

type UpdateMedicationInput = MedicationChanges & {
  userId: string
  medicationId: string
}

export class UpdateMedication {
  constructor(private readonly medications: MedicationRepository) {}

  async execute(
    input: UpdateMedicationInput,
  ): Promise<Either<DomainError, Medication>> {
    const { userId, medicationId, ...changes } = input

    const medication = await this.medications.findById(medicationId, userId)
    if (!medication) return left(new MedicationNotFound(medicationId))
    if (medication.userId !== userId) return left(new NotTheAuthor())

    const visit = await this.medications.findVisit(medication.visitId, userId)
    if (visit?.finishedAt) return left(new VisitFinished())

    const result = medication.update(changes)
    if (result.isLeft()) return left(result.value)

    await this.medications.update(result.value)

    return right(result.value)
  }
}
