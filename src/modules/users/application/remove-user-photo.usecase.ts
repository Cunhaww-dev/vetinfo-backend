import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { FileStorage } from '../../../shared/storage/file-storage.ts'
import { UserNotFound } from '../domain/errors/user-not-found.ts'
import type { User } from '../domain/user-entity.ts'
import type { UserRepository } from '../domain/user-repository.ts'

// Sem foto já é o resultado esperado, então remover de novo não dá erro
export class RemoveUserPhoto {
  constructor(
    private readonly users: UserRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(input: { userId: string }): Promise<Either<DomainError, User>> {
    const user = await this.users.findById(input.userId)
    if (!user) return left(new UserNotFound(input.userId))
    if (!user.photoKey) return right(user)

    const updated = user.changePhoto(null)
    await this.users.update(updated)
    await this.storage.remove(user.photoKey)

    return right(updated)
  }
}
