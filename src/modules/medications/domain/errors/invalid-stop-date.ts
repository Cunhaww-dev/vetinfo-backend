import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class InvalidStopDate extends DomainError {
  readonly code = 'INVALID_STOP_DATE'
  readonly type = 'invalid'

  constructor() {
    super('The stop date cannot be before the start date or in the future')
  }
}
