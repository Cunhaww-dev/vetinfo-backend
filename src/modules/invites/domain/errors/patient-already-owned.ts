import { DomainError } from '../../../../shared/errors/domain-error.ts'

// O pet já tem um tutor com conta. Só um tutor é dono do pet.
export class PatientAlreadyOwned extends DomainError {
  readonly code = 'PATIENT_ALREADY_OWNED'
  readonly type = 'conflict'

  constructor() {
    super('This pet already has an owner')
  }
}
