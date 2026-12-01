import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class TypeAlreadyConfirmed extends DomainError {
  readonly code = 'TYPE_ALREADY_CONFIRMED'
  readonly type = 'conflict'

  constructor() {
    super('The account type was already confirmed')
  }
}
