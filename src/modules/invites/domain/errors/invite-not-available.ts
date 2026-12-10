import { DomainError } from '../../../../shared/errors/domain-error.ts'
import type { InviteStatus } from '../invite-entity.ts'

// O convite existiu, mas já foi usado, revogado ou venceu
export class InviteNotAvailable extends DomainError {
  readonly code = 'INVITE_NOT_AVAILABLE'
  readonly type = 'gone'

  constructor(readonly status: Exclude<InviteStatus, 'open'>) {
    super(`Invite is not available: ${status}`)
  }
}
