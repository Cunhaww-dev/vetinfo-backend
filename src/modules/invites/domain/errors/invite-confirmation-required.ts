import { DomainError } from '../../../../shared/errors/domain-error.ts'

// O tutor precisa confirmar que o pet é dele e aceitar o acesso do vet
export class InviteConfirmationRequired extends DomainError {
  readonly code = 'INVITE_CONFIRMATION_REQUIRED'
  readonly type = 'invalid'

  constructor() {
    super('Confirm that this pet is yours to accept the invite')
  }
}
