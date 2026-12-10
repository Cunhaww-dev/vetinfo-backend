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

type PetParams = { patientId: string }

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
  ) {}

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
