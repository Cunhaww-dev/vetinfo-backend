import { Router } from 'express'
import { ensureAuthenticated } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { uploadFile } from '../../../shared/http/upload-file.middleware.ts'
import { validateBody } from '../../../shared/http/validate-body.middleware.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import { fileStorage } from '../../../shared/storage/storage.ts'
import { ChangePatientPhoto } from '../application/change-patient-photo.usecase.ts'
import { GetPatientPhoto } from '../application/get-patient-photo.usecase.ts'
import { RemovePatientPhoto } from '../application/remove-patient-photo.usecase.ts'
import { DeletePatient } from '../application/delete-patient.usecase.ts'
import { GetPatient } from '../application/get-patient.usecase.ts'
import { ListPatients } from '../application/list-patients.usecase.ts'
import { RegisterPatient } from '../application/register-patient.usecase.ts'
import { UpdatePatient } from '../application/update-patient.usecase.ts'
import { ListPatientChanges } from '../application/list-patient-changes.usecase.ts'
import {
  registerPatientSchema,
  updatePatientSchema,
} from '../patient.schema.ts'
import { PatientController } from './patient.controller.ts'
import { PrismaPatientRepository } from './prisma-patient.repository.ts'

export const MAX_PHOTO_SIZE_MB = 5

const patientRepository = new PrismaPatientRepository(prisma)

const controller = new PatientController(
  new RegisterPatient(patientRepository),
  new ListPatients(patientRepository),
  new GetPatient(patientRepository),
  new UpdatePatient(patientRepository),
  new ChangePatientPhoto(patientRepository, fileStorage),
  new GetPatientPhoto(patientRepository, fileStorage),
  new RemovePatientPhoto(patientRepository, fileStorage),
  new DeletePatient(patientRepository),
  new ListPatientChanges(patientRepository),
)

export const patientRouter = Router()

// Todas as rotas de paciente pedem login
patientRouter.use('/patients', ensureAuthenticated)

patientRouter.post(
  '/patients',
  validateBody(registerPatientSchema),
  controller.register,
)
patientRouter.get('/patients', controller.list)
patientRouter.get('/patients/:patientId', controller.show)
patientRouter.patch(
  '/patients/:patientId',
  validateBody(updatePatientSchema),
  controller.update,
)
patientRouter.delete('/patients/:patientId', controller.remove)
patientRouter.get('/patients/:patientId/changes', controller.changes)
patientRouter.put(
  '/patients/:patientId/photo',
  uploadFile(MAX_PHOTO_SIZE_MB),
  controller.changePhoto,
)
patientRouter.get('/patients/:patientId/photo', controller.photo)
patientRouter.delete('/patients/:patientId/photo', controller.removePhoto)
