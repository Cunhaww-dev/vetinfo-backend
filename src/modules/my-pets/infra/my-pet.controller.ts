import type { Request, Response } from 'express'
import type { AuthLocals } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { sendFile } from '../../../shared/http/send-file.ts'
import type { ChangePatientPhoto } from '../../patients/application/change-patient-photo.usecase.ts'
import type { GetPatientPhoto } from '../../patients/application/get-patient-photo.usecase.ts'
import type { Patient } from '../../patients/domain/patient-entity.ts'
import type { GetMyPet } from '../application/get-my-pet.usecase.ts'
import type { ListMyPets } from '../application/list-my-pets.usecase.ts'
import type { RegisterMyPet } from '../application/register-my-pet.usecase.ts'
import type { RenameMyPet } from '../application/rename-my-pet.usecase.ts'
import type { DownloadMyPetAttachment } from '../application/download-my-pet-attachment.usecase.ts'
import type { GetMyPetRecord } from '../application/get-my-pet-record.usecase.ts'
import type { ListMyPetAccesses } from '../application/list-my-pet-accesses.usecase.ts'
import type { ListMyPetChanges } from '../application/list-my-pet-changes.usecase.ts'
import type { RevokeMyPetAccess } from '../application/revoke-my-pet-access.usecase.ts'
import type {
  PetAccess,
  PetRecord,
  SummaryVaccine,
} from '../domain/my-pet-reader.ts'
import type { PatientChange } from '../../patients/domain/patient-change.ts'

type PetParams = { patientId: string }
type AccessParams = PetParams & { accessId: string }
type AttachmentParams = PetParams & { attachmentId: string }

const day = (date: Date) => date.toISOString().slice(0, 10)
const dayOrNull = (date: Date | null) => (date ? day(date) : null)

function accessToHttp(access: PetAccess) {
  return {
    id: access.id,
    vet: access.vet,
    grantedAt: access.grantedAt.toISOString(),
    grantedBy: access.grantedBy,
    revokedAt: access.revokedAt?.toISOString() ?? null,
    active: access.revokedAt === null,
  }
}

const vaccineToHttp = (v: SummaryVaccine) => ({
  ...v,
  appliedAt: day(v.appliedAt),
  nextDoseAt: dayOrNull(v.nextDoseAt),
})

function recordToHttp(record: PetRecord, patientId: string) {
  return {
    visits: record.visits.map((visit) => ({
      ...visit,
      visitedAt: visit.visitedAt.toISOString(),
      medications: visit.medications.map((m) => ({
        ...m,
        startDate: day(m.startDate),
        endDate: dayOrNull(m.endDate),
        stoppedAt: dayOrNull(m.stoppedAt),
      })),
      vaccines: visit.vaccines.map(vaccineToHttp),
      attachments: visit.attachments.map((a) => ({
        ...a,
        createdAt: a.createdAt.toISOString(),
        url: `/me/pets/${patientId}/attachments/${a.id}/file`,
      })),
    })),
    otherVaccines: record.otherVaccines.map(vaccineToHttp),
  }
}

const changeToHttp = (change: PatientChange) => ({
  ...change,
  changedAt: change.changedAt.toISOString(),
})

// O que o tutor vê do cadastro. O tutor da clínica (guardianId) é dado do vet.
export function myPetToHttp(pet: Patient) {
  return {
    id: pet.id,
    name: pet.name,
    breed: { id: pet.breed.id, name: pet.breed.name },
    species: { id: pet.breed.species.id, name: pet.breed.species.name },
    sex: pet.sex,
    neutered: pet.neutered,
    coatColor: pet.coatColor,
    birthDate: pet.birthDate.toISOString().slice(0, 10),
    microchip: pet.microchip,
    photoUrl: pet.photoKey
      ? `/me/pets/${pet.id}/photo?v=${pet.photoKey.split('-').pop()}`
      : null,
    createdAt: pet.createdAt.toISOString(),
  }
}

export class MyPetController {
  constructor(
    private readonly registerMyPet: RegisterMyPet,
    private readonly listMyPets: ListMyPets,
    private readonly getMyPet: GetMyPet,
    private readonly renameMyPet: RenameMyPet,
    private readonly changePhoto: ChangePatientPhoto,
    private readonly getPhoto: GetPatientPhoto,
    private readonly listAccesses: ListMyPetAccesses,
    private readonly revokeAccess: RevokeMyPetAccess,
    private readonly getRecord: GetMyPetRecord,
    private readonly downloadAttachment: DownloadMyPetAttachment,
    private readonly listChanges: ListMyPetChanges,
  ) {}

  accesses = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.listAccesses.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(result.value.map(accessToHttp))
  }

  revoke = async (
    req: Request<AccessParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.revokeAccess.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
      accessId: req.params.accessId,
    })
    if (result.isLeft()) throw result.value
    return res.status(204).send()
  }

  record = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.getRecord.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value
    return res
      .status(200)
      .json(recordToHttp(result.value, req.params.patientId))
  }

  attachment = async (
    req: Request<AttachmentParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.downloadAttachment.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
      attachmentId: req.params.attachmentId,
    })
    if (result.isLeft()) throw result.value
    const { fileName, ...file } = result.value
    return sendFile(res, { name: fileName, ...file })
  }

  changes = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.listChanges.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(result.value.map(changeToHttp))
  }

  register = async (req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.registerMyPet.execute({
      ...req.body,
      birthDate: new Date(req.body.birthDate),
      userId: res.locals.userId,
    })
    if (result.isLeft()) throw result.value
    return res.status(201).json(myPetToHttp(result.value))
  }

  list = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const pets = await this.listMyPets.execute({ userId: res.locals.userId })
    return res.status(200).json(pets.map(myPetToHttp))
  }

  show = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.getMyPet.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(myPetToHttp(result.value))
  }

  rename = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.renameMyPet.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
      name: req.body.name,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(myPetToHttp(result.value))
  }

  uploadPhoto = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const file = req.file as Express.Multer.File // o uploadFile garante
    const result = await this.changePhoto.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
      content: file.buffer,
      asOwner: true,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(myPetToHttp(result.value))
  }

  photo = async (
    req: Request<PetParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.getPhoto.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
      asOwner: true,
    })
    if (result.isLeft()) throw result.value
    return sendFile(res, { name: 'foto', ...result.value })
  }
}
