import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { FileStorage } from '../../../shared/storage/file-storage.ts'
import { AttachmentNotFound } from '../../attachments/domain/errors/attachment-not-found.ts'
import type { PatientRepository } from '../../patients/domain/patient-repository.ts'
import type { MyPetReader } from '../domain/my-pet-reader.ts'
import { ownedPet } from './owned-pet.ts'

type Download = { fileName: string; contentType: string; content: Buffer }

// O tutor baixa o exame ou o laudo de um atendimento do pet dele
export class DownloadMyPetAttachment {
  constructor(
    private readonly patients: PatientRepository,
    private readonly reader: MyPetReader,
    private readonly storage: FileStorage,
  ) {}

  async execute(input: {
    userId: string
    patientId: string
    attachmentId: string
  }): Promise<Either<DomainError, Download>> {
    const pet = await ownedPet(this.patients, input)
    if (pet.isLeft()) return left(pet.value)

    const file = await this.reader.findAttachment(
      pet.value.id,
      input.attachmentId,
    )
    if (!file) return left(new AttachmentNotFound(input.attachmentId))

    const content = await this.storage.read(file.storageKey)
    return right({
      fileName: file.fileName,
      contentType: file.contentType,
      content,
    })
  }
}
