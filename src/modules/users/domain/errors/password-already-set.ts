import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class PasswordAlreadySet extends DomainError {
  readonly code = 'PASSWORD_ALREADY_SET'
  readonly type = 'conflict'

  constructor() {
    super('This account already has a password')
  }
}
