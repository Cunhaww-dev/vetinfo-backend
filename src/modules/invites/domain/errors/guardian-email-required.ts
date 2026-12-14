import { DomainError } from '../../../../shared/errors/domain-error.ts'

// O convite vai para o e-mail do tutor. Sem tutor com e-mail, não tem convite.
export class GuardianEmailRequired extends DomainError {
  readonly code = 'GUARDIAN_EMAIL_REQUIRED'
  readonly type = 'invalid'

  constructor() {
    super('The pet needs a guardian with an email to receive an invite')
  }
}
