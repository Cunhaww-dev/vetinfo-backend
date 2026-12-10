import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class AccessNotFound extends DomainError {
  readonly code = 'ACCESS_NOT_FOUND'
  readonly type = 'not_found'

  constructor(id: string) {
    super(`Access ${id} not found or already revoked`)
  }
}
