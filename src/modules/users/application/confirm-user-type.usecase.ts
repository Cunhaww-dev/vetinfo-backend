import { left, right, type Either } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { UserNotFound } from '../domain/errors/user-not-found.ts'
import type { User } from '../domain/user-entity.ts'
import type { UserRepository } from '../domain/user-repository.ts'

type ConfirmUserTypeInput = {
  userId: string
  // null = segue estudante
  crmv: string | null
  // true = vira tutor
  guardian?: boolean
}

// O primeiro acesso de quem entrou pelo Google
export class ConfirmUserType {
  constructor(private readonly users: UserRepository) {}

  async execute(
    input: ConfirmUserTypeInput,
  ): Promise<Either<DomainError, User>> {
    const user = await this.users.findById(input.userId)
    if (!user) return left(new UserNotFound(input.userId))

    const result = user.confirmType(input.crmv, input.guardian)
    if (result.isLeft()) return left(result.value)

    await this.users.update(result.value)
    return right(result.value)
  }
}
