import type { Request, Response } from 'express'
import type { AuthLocals } from '../../../shared/http/ensure-authenticated.middleware.ts'
import type { GetUserProfile } from '../application/get-user-profile.usecase.ts'
import type { RegisterUser } from '../application/register-user.usecase.ts'
import type { ActivateCrmv } from '../application/activate-crmv.usecase.ts'
import type { ConfirmUserType } from '../application/confirm-user-type.usecase.ts'
import type { SetUserPassword } from '../application/set-user-password.usecase.ts'
import type { ChangeUserPhoto } from '../application/change-user-photo.usecase.ts'
import type { GetUserPhoto } from '../application/get-user-photo.usecase.ts'
import type { RemoveUserPhoto } from '../application/remove-user-photo.usecase.ts'
import type { UpdateUserProfile } from '../application/update-user-profile.usecase.ts'
import type { User } from '../domain/user-entity.ts'
import { sendFile } from '../../../shared/http/send-file.ts'

// Formato do User na resposta HTTP. Um lugar só, todas as rotas usam.
function toHttp(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    type: user.type,
    crmv: user.crmv,
    crmvActivatedAt: user.crmvActivatedAt?.toISOString() ?? null,
    typeConfirmedAt: user.typeConfirmedAt?.toISOString() ?? null,
    ...user.profile,
    // O ?v= muda a cada foto nova: o navegador não mostra a antiga do cache
    photoUrl: user.photoKey
      ? `/users/me/photo?v=${user.photoKey.split('-').pop()}`
      : null,
    createdAt: user.createdAt.toISOString(),
  }
}

export class UserController {
  constructor(
    private readonly registerUser: RegisterUser,
    private readonly getUserProfile: GetUserProfile,
    private readonly activateCrmvUseCase: ActivateCrmv,
    private readonly updateUserProfile: UpdateUserProfile,
    private readonly changeUserPhoto: ChangeUserPhoto,
    private readonly getUserPhoto: GetUserPhoto,
    private readonly removeUserPhoto: RemoveUserPhoto,
    private readonly confirmUserType: ConfirmUserType,
    private readonly setUserPassword: SetUserPassword,
  ) {}

  setPassword = async (req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.setUserPassword.execute({
      userId: res.locals.userId,
      password: req.body.newPassword,
    })
    if (result.isLeft()) throw result.value

    return res.status(204).send()
  }

  confirmType = async (req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.confirmUserType.execute({
      userId: res.locals.userId,
      crmv: req.body.crmv,
      guardian: req.body.guardian,
    })
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }

  updateProfile = async (req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.updateUserProfile.execute({
      ...req.body,
      userId: res.locals.userId,
    })
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }

  changePhoto = async (req: Request, res: Response<unknown, AuthLocals>) => {
    // O uploadFile garante o req.file antes de chegar aqui
    const file = req.file as Express.Multer.File

    const result = await this.changeUserPhoto.execute({
      userId: res.locals.userId,
      content: file.buffer,
    })
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }

  photo = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.getUserPhoto.execute({
      userId: res.locals.userId,
    })
    if (result.isLeft()) throw result.value

    return sendFile(res, { name: 'foto', ...result.value })
  }

  removePhoto = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.removeUserPhoto.execute({
      userId: res.locals.userId,
    })
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }

  register = async (req: Request, res: Response) => {
    const { name, email, password, type, crmv, returnTo } = req.body

    const result = await this.registerUser.execute({
      name,
      email,
      password,
      type,
      crmv,
      returnTo,
    })

    // O erro segue para o errorHandler, que escolhe o status pelo type
    if (result.isLeft()) throw result.value

    return res.status(201).json(toHttp(result.value))
  }

  me = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.getUserProfile.execute({
      userId: res.locals.userId,
    })

    // O erro segue para o errorHandler, que escolhe o status pelo type
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }

  activateCrmv = async (req: Request, res: Response<unknown, AuthLocals>) => {
    const result = await this.activateCrmvUseCase.execute({
      userId: res.locals.userId,
      crmv: req.body.crmv,
    })

    // O erro segue para o errorHandler, que escolhe o status pelo type
    if (result.isLeft()) throw result.value

    return res.status(200).json(toHttp(result.value))
  }
}
