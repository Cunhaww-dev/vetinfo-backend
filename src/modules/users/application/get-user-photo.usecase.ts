import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { FileStorage } from '../../../shared/storage/file-storage.ts'
import { detectFileType } from '../../../shared/storage/file-type.ts'
import { UserNotFound } from '../domain/errors/user-not-found.ts'
import { UserPhotoNotFound } from '../domain/errors/user-photo-not-found.ts'
import type { UserRepository } from '../domain/user-repository.ts'

type Photo = { content: Buffer; contentType: string }

export class GetUserPhoto {
  constructor(
    private readonly users: UserRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(input: {
    userId: string
  }): Promise<Either<DomainError, Photo>> {
    const user = await this.users.findById(input.userId)
    if (!user) return left(new UserNotFound(input.userId))
    if (!user.photoKey) return left(new UserPhotoNotFound())

    const content = await this.storage.read(user.photoKey)
    const contentType = detectFileType(content) ?? 'application/octet-stream'

    return right({ content, contentType })
  }
}
