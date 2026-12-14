import { DomainError } from '../../../../shared/errors/domain-error.ts'

// O convite de dono é para o e-mail que o vet cadastrou. Outra conta não aceita.
export class InviteEmailMismatch extends DomainError {
  readonly code = 'INVITE_EMAIL_MISMATCH'
  readonly type = 'forbidden'

  constructor() {
    super('This invite was sent to another email')
  }
}
