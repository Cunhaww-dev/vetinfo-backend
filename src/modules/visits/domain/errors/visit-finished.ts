import { DomainError } from '../../../../shared/errors/domain-error.ts'

// Finalizado é finalizado: o atendimento, as medicações e as vacinas dele não mudam mais
export class VisitFinished extends DomainError {
  readonly code = 'VISIT_FINISHED'
  readonly type = 'conflict'

  constructor() {
    super('A finished visit cannot be changed')
  }
}
