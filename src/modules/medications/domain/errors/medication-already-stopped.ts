import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class MedicationAlreadyStopped extends DomainError {
  readonly code = 'MEDICATION_ALREADY_STOPPED'
  readonly type = 'conflict'

  constructor() {
    super('This medication was already stopped')
  }
}
