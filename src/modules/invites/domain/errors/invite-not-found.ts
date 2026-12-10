import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class InviteNotFound extends DomainError {
  readonly code = 'INVITE_NOT_FOUND'
  readonly type = 'not_found'

  constructor() {
    super('Invite not found')
  }
}
