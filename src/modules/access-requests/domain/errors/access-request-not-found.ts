import { DomainError } from '../../../../shared/errors/domain-error.ts'

// Não existe, não é desta conta, ou já foi respondido
export class AccessRequestNotFound extends DomainError {
  readonly code = 'ACCESS_REQUEST_NOT_FOUND'
  readonly type = 'not_found'

  constructor() {
    super('Access request not found')
  }
}
