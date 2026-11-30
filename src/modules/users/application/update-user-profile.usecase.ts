import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { UserNotFound } from '../domain/errors/user-not-found.ts'
import type { UpdateProfileInput, User } from '../domain/user-entity.ts'
import type { UserRepository } from '../domain/user-repository.ts'

type UpdateUserProfileInput = UpdateProfileInput & { userId: string }

export class UpdateUserProfile {
  constructor(private readonly users: UserRepository) {}

  async execute({
    userId,
    ...changes
  }: UpdateUserProfileInput): Promise<Either<DomainError, User>> {
    const user = await this.users.findById(userId)
    if (!user) return left(new UserNotFound(userId))

    const result = user.updateProfile(changes)
    if (result.isLeft()) return left(result.value)

    await this.users.update(result.value)
    return right(result.value)
  }
}
