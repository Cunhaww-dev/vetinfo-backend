import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { NotTheAuthor } from '../../../shared/errors/not-the-author.ts'
import { VisitFinished } from '../../visits/domain/errors/visit-finished.ts'
import { MedicationNotFound } from '../domain/errors/medication-not-found.ts'
import type { MedicationRepository } from '../domain/medication-repository.ts'

type DeleteMedicationInput = {
  userId: string
  medicationId: string
}

// Soft delete: o registro some do app, mas fica no banco.
// O prontuário é documento clínico, então nada sai de verdade.
// Só sai a medicação de um atendimento em andamento.
export class DeleteMedication {
  constructor(private readonly medications: MedicationRepository) {}

  async execute(
    input: DeleteMedicationInput,
  ): Promise<Either<DomainError, null>> {
    const medication = await this.medications.findById(
      input.medicationId,
      input.userId,
    )
    if (!medication) return left(new MedicationNotFound(input.medicationId))
    if (medication.userId !== input.userId) return left(new NotTheAuthor())

    const visit = await this.medications.findVisit(
      medication.visitId,
      input.userId,
    )
    if (visit?.finishedAt) return left(new VisitFinished())

    const deleted = await this.medications.softDelete(
      input.medicationId,
      input.userId,
    )
    if (!deleted) return left(new MedicationNotFound(input.medicationId))

    return right(null)
  }
}
