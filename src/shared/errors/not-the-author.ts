import { DomainError } from './domain-error.ts'

// O vet vê o registro (tem acesso ao pet), mas não foi ele quem escreveu.
// Só o autor muda o atendimento, a medicação, a vacina, o anexo e o tutor.
export class NotTheAuthor extends DomainError {
  readonly code = 'NOT_THE_AUTHOR'
  readonly type = 'forbidden'

  constructor() {
    super('Only the author can change this record')
  }
}
