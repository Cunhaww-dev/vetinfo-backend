import { DomainError } from './domain-error.ts'

// O usuário está logado, mas o tipo da conta não faz isso.
// Ex.: o tutor numa rota de vet, ou o vet aceitando o convite de tutor.
export class WrongAccountType extends DomainError {
  readonly code = 'WRONG_ACCOUNT_TYPE'
  readonly type = 'forbidden'

  constructor() {
    super('Your account type cannot do this')
  }
}
