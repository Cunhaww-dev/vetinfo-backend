import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class InvalidProfile extends DomainError {
  readonly code = 'INVALID_PROFILE'
  readonly type = 'invalid'

  constructor(readonly field: 'name' | 'state') {
    super(
      field === 'name'
        ? 'Name must have at least 3 characters'
        : 'State must be a valid UF, like SP',
    )
  }
}
