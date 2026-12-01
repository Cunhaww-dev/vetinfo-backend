import { DomainError } from '../../../../shared/errors/domain-error.ts'

const MESSAGES = {
  name: 'Name must have at least 3 characters',
  state: 'State must be a valid UF, like SP',
  specialties: 'Choose up to 5 areas from the list',
}

export class InvalidProfile extends DomainError {
  readonly code = 'INVALID_PROFILE'
  readonly type = 'invalid'

  constructor(readonly field: 'name' | 'state' | 'specialties') {
    super(MESSAGES[field])
  }
}
