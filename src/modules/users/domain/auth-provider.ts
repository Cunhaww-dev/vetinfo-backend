import type { Either } from '../../../shared/either/either.ts'
import type { EmailAlreadyInUse } from './errors/email-already-in-use.ts'
import type { PasswordAlreadySet } from './errors/password-already-set.ts'
import type { User } from './user-entity.ts'

export interface AuthProvider {
  // Left quando o e-mail entrou no banco entre a checagem do use case e o cadastro.
  // Envia o e-mail de confirmação. O link volta para returnTo (tela do front).
  signUp(
    user: User,
    password: string,
    returnTo: string | null,
  ): Promise<Either<EmailAlreadyInUse, User>>
  // Cria a primeira senha (conta do Google). Left quando já existe uma.
  setPassword(
    userId: string,
    password: string,
  ): Promise<Either<PasswordAlreadySet, void>>
}
