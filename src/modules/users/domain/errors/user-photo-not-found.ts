import { DomainError } from '../../../../shared/errors/domain-error.ts'

export class UserPhotoNotFound extends DomainError {
  readonly code = 'PHOTO_NOT_FOUND'
  readonly type = 'not_found'

  constructor() {
    super('The user has no photo')
  }
}
