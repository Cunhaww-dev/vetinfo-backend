import type { Either } from '../../../shared/either/either.ts'
import type { AuthProvider } from '../domain/auth-provider.ts'
import type { PasswordAlreadySet } from '../domain/errors/password-already-set.ts'

type SetUserPasswordInput = {
  userId: string
  password: string
}

// Quem entrou pelo Google não tem senha. Aqui cria a primeira, sem pedir a atual:
// a pessoa já está logada. Para trocar uma senha que existe, é o /change-password.
export class SetUserPassword {
  constructor(private readonly authProvider: AuthProvider) {}

  execute(
    input: SetUserPasswordInput,
  ): Promise<Either<PasswordAlreadySet, void>> {
    return this.authProvider.setPassword(input.userId, input.password)
  }
}
