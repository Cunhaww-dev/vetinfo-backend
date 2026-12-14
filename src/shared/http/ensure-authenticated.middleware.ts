import type { Request, Response, NextFunction } from 'express'
import { auth } from '../auth/auth.ts'
import { fromNodeHeaders } from 'better-auth/node'
import { WrongAccountType } from '../errors/wrong-account-type.ts'

export type AccountType = 'professional' | 'student' | 'guardian'

export type AuthLocals = {
  userId: string
  userType: AccountType
  userEmail: string
}

// Confere a sessão e o tipo da conta. Sem lista, qualquer tipo passa.
function ensureSession(...types: AccountType[]) {
  return async (
    req: Request,
    res: Response<unknown, AuthLocals>,
    next: NextFunction,
  ) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    })

    if (!session) {
      res
        .status(401)
        .json({ code: 'UNAUTHORIZED', message: 'You need to be logged in' })
      return
    }

    const userType = session.user.type as AccountType
    if (types.length > 0 && !types.includes(userType)) {
      const error = new WrongAccountType()
      res.status(403).json({ code: error.code, message: error.message })
      return
    }

    res.locals.userId = session.user.id // Evita mexer no tipo global
    res.locals.userType = userType
    res.locals.userEmail = session.user.email

    next()
  }
}

export const ensureAuthenticated = ensureSession()

// As rotas da clínica (pet, atendimento, tutor...): o vet e o estudante.
// O tutor tem as rotas dele, em /me/pets.
export const ensureVet = ensureSession('professional', 'student')

export const ensureGuardian = ensureSession('guardian')
