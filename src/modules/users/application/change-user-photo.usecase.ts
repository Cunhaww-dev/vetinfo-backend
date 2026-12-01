import { randomUUID } from 'node:crypto'
import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { FileStorage } from '../../../shared/storage/file-storage.ts'
import { detectFileType } from '../../../shared/storage/file-type.ts'
import { InvalidPhotoType } from '../../patients/domain/errors/invalid-photo-type.ts'
import { UserNotFound } from '../domain/errors/user-not-found.ts'
import type { User } from '../domain/user-entity.ts'
import type { UserRepository } from '../domain/user-repository.ts'

type ChangeUserPhotoInput = {
  userId: string
  content: Buffer
}

// Igual à foto do paciente: confere o tipo pelos bytes, salva com chave nova
// e só apaga a antiga depois que o banco aponta para a nova
export class ChangeUserPhoto {
  constructor(
    private readonly users: UserRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(
    input: ChangeUserPhotoInput,
  ): Promise<Either<DomainError, User>> {
    const user = await this.users.findById(input.userId)
    if (!user) return left(new UserNotFound(input.userId))

    const contentType = detectFileType(input.content)
    if (!contentType || contentType === 'application/pdf')
      return left(new InvalidPhotoType())

    const photoKey = `users/${user.id}/photo-${randomUUID()}`
    await this.storage.save(photoKey, input.content, contentType)

    const updated = user.changePhoto(photoKey)
    await this.users.update(updated)

    if (user.photoKey) await this.storage.remove(user.photoKey)

    return right(updated)
  }
}
