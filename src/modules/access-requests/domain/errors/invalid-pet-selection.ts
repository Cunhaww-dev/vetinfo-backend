import { DomainError } from '../../../../shared/errors/domain-error.ts'

// O tutor aprova escolhendo pets dele. Pet de outro tutor não entra.
export class InvalidPetSelection extends DomainError {
  readonly code = 'INVALID_PET_SELECTION'
  readonly type = 'invalid'

  constructor() {
    super('Choose one or more of your pets')
  }
}
