import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class MedicationNotContinuous extends DomainError {
  readonly code = 'MEDICATION_NOT_CONTINUOUS'
  readonly type = 'invalid'

  constructor() {
    super('Only a continuous use medication can be stopped')
  }
}
