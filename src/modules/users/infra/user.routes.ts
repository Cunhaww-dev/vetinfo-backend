import { Router } from 'express'
import { prisma } from '../../../shared/prisma/client.ts'
import { ensureAuthenticated } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { validateBody } from '../../../shared/http/validate-body.middleware.ts'
import { GetUserProfile } from '../application/get-user-profile.usecase.ts'
import { uploadFile } from '../../../shared/http/upload-file.middleware.ts'
import { fileStorage } from '../../../shared/storage/storage.ts'
import { MAX_PHOTO_SIZE_MB } from '../../patients/infra/patient.routes.ts'
import { ChangeUserPhoto } from '../application/change-user-photo.usecase.ts'
import { GetUserPhoto } from '../application/get-user-photo.usecase.ts'
import { RemoveUserPhoto } from '../application/remove-user-photo.usecase.ts'
import { UpdateUserProfile } from '../application/update-user-profile.usecase.ts'
import {
  activateCrmvSchema,
  confirmTypeSchema,
  setPasswordSchema,
  registerUserSchema,
  updateProfileSchema,
} from '../user.schema.ts'
import { RegisterUser } from '../application/register-user.usecase.ts'
import { ActivateCrmv } from '../application/activate-crmv.usecase.ts'
import { ConfirmUserType } from '../application/confirm-user-type.usecase.ts'
import { SetUserPassword } from '../application/set-user-password.usecase.ts'
import { BetterAuthProvider } from './better-auth-provider.ts'
import { PrismaUserRepository } from './prisma-user.repository.ts'
import { UserController } from './user.controller.ts'

const userRepository = new PrismaUserRepository(prisma)
const authProvider = new BetterAuthProvider()

const controller = new UserController(
  new RegisterUser(userRepository, authProvider),
  new GetUserProfile(userRepository),
  new ActivateCrmv(userRepository),
  new UpdateUserProfile(userRepository),
  new ChangeUserPhoto(userRepository, fileStorage),
  new GetUserPhoto(userRepository, fileStorage),
  new RemoveUserPhoto(userRepository, fileStorage),
  new ConfirmUserType(userRepository),
  new SetUserPassword(authProvider),
)

export const userRouter = Router()

userRouter.post('/users', validateBody(registerUserSchema), controller.register)

userRouter.get('/users/me', ensureAuthenticated, controller.me)

userRouter.patch(
  '/users/me',
  ensureAuthenticated,
  validateBody(updateProfileSchema),
  controller.updateProfile,
)

userRouter.put(
  '/users/me/photo',
  ensureAuthenticated,
  uploadFile(MAX_PHOTO_SIZE_MB),
  controller.changePhoto,
)
userRouter.get('/users/me/photo', ensureAuthenticated, controller.photo)
userRouter.delete(
  '/users/me/photo',
  ensureAuthenticated,
  controller.removePhoto,
)

userRouter.patch(
  '/users/me/crmv',
  ensureAuthenticated,
  validateBody(activateCrmvSchema),
  controller.activateCrmv,
)

// Primeiro acesso de quem entrou pelo Google: escolhe estudante ou profissional
userRouter.post(
  '/users/me/type',
  ensureAuthenticated,
  validateBody(confirmTypeSchema),
  controller.confirmType,
)

// Quem entrou pelo Google cria a primeira senha
userRouter.post(
  '/users/me/password',
  ensureAuthenticated,
  validateBody(setPasswordSchema),
  controller.setPassword,
)

// Esta é a parte mais importante do passo. Este arquivo é o único lugar onde as peças se encontram. É aqui que a porta (AuthProvider) recebe o adaptador real (BetterAuthProvider).
// O nome deste lugar é composition root. Em Clean Arch, só ele conhece todas as camadas. Se um dia você trocar o better-auth, a mudança é só uma linha aqui: new BetterAuthProvider() vira new OutroProvider().
