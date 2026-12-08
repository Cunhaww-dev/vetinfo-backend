import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { NotTheAuthor } from '../../../shared/errors/not-the-author.ts'
import { MedicationNotFound } from '../domain/errors/medication-not-found.ts'
import type { Medication } from '../domain/medication-entity.ts'
import type { MedicationRepository } from '../domain/medication-repository.ts'

type StopMedicationInput = {
  userId: string
  medicationId: string
  stoppedAt?: Date | undefined
}

// Encerra o uso contínuo. Não olha se o atendimento foi finalizado: é a única
// mudança que vale depois disso, e ela não reescreve a prescrição.
export class StopMedication {
  constructor(private readonly medications: MedicationRepository) {}

  async execute(
    input: StopMedicationInput,
  ): Promise<Either<DomainError, Medication>> {
    const medication = await this.medications.findById(
      input.medicationId,
      input.userId,
    )
    if (!medication) return left(new MedicationNotFound(input.medicationId))
    if (medication.userId !== input.userId) return left(new NotTheAuthor())

    const today = new Date(new Date().toISOString().slice(0, 10))
    const result = medication.stop(input.stoppedAt ?? today)
    if (result.isLeft()) return left(result.value)

    await this.medications.update(result.value)

    return right(result.value)
  }
}
