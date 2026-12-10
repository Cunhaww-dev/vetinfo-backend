import { Router } from 'express'
import { ensureGuardian } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { uploadFile } from '../../../shared/http/upload-file.middleware.ts'
import { validateBody } from '../../../shared/http/validate-body.middleware.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import { fileStorage } from '../../../shared/storage/storage.ts'
import { ChangePatientPhoto } from '../../patients/application/change-patient-photo.usecase.ts'
import { GetPatientPhoto } from '../../patients/application/get-patient-photo.usecase.ts'
import { MAX_PHOTO_SIZE_MB } from '../../patients/infra/patient.routes.ts'
import { PrismaPatientRepository } from '../../patients/infra/prisma-patient.repository.ts'
import { GetMyPet } from '../application/get-my-pet.usecase.ts'
import { ListMyPets } from '../application/list-my-pets.usecase.ts'
import { RegisterMyPet } from '../application/register-my-pet.usecase.ts'
import { RenameMyPet } from '../application/rename-my-pet.usecase.ts'
import { registerMyPetSchema, renameMyPetSchema } from '../my-pet.schema.ts'
import { MyPetController } from './my-pet.controller.ts'

const patients = new PrismaPatientRepository(prisma)

const controller = new MyPetController(
  new RegisterMyPet(patients),
  new ListMyPets(patients),
  new GetMyPet(patients),
  new RenameMyPet(patients),
  new ChangePatientPhoto(patients, fileStorage),
  new GetPatientPhoto(patients, fileStorage),
)

export const myPetRouter = Router()

// As rotas do tutor: só a conta de tutor, e só os pets que são dele
myPetRouter.use('/me/pets', ensureGuardian)

myPetRouter.post(
  '/me/pets',
  validateBody(registerMyPetSchema),
  controller.register,
)
myPetRouter.get('/me/pets', controller.list)
myPetRouter.get('/me/pets/:patientId', controller.show)
myPetRouter.patch(
  '/me/pets/:patientId',
  validateBody(renameMyPetSchema),
  controller.rename,
)
myPetRouter.put(
  '/me/pets/:patientId/photo',
  uploadFile(MAX_PHOTO_SIZE_MB),
  controller.uploadPhoto,
)
myPetRouter.get('/me/pets/:patientId/photo', controller.photo)
