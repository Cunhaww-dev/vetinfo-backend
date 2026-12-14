import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class TooManyPendingRequests extends DomainError {
  readonly code = 'TOO_MANY_PENDING_REQUESTS'
  readonly type = 'conflict'

  constructor() {
    super('Too many access requests without an answer')
  }
}
