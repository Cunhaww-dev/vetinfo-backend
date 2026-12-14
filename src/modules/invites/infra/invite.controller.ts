import type { Request, Response } from 'express'
import { maskEmail } from '../../../shared/email/mask-email.ts'
import type { AuthLocals } from '../../../shared/http/ensure-authenticated.middleware.ts'
import type { AcceptInvite } from '../application/accept-invite.usecase.ts'
import type {
  CreateOwnerInvite,
  CreatedInvite,
} from '../application/create-owner-invite.usecase.ts'
import type { PreviewInvite } from '../application/preview-invite.usecase.ts'
import type { CreateVetInvite } from '../application/create-vet-invite.usecase.ts'

type PatientParams = { patientId: string }
type CodeParams = { code: string }

export function createdInviteToHttp({ invite, code, sentTo }: CreatedInvite) {
  return {
    id: invite.id,
    kind: invite.kind,
    code,
    expiresAt: invite.expiresAt.toISOString(),
    ...(sentTo ? { sentTo } : {}),
  }
}

export class InviteController {
  constructor(
    private readonly createOwnerInvite: CreateOwnerInvite,
    private readonly previewInvite: PreviewInvite,
    private readonly acceptInvite: AcceptInvite,
    private readonly createVetInvite: CreateVetInvite,
  ) {}

  createForVet = async (
    req: Request<PatientParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.createVetInvite.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value

    return res.status(201).json(createdInviteToHttp(result.value))
  }

  createForOwner = async (
    req: Request<PatientParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.createOwnerInvite.execute({
      userId: res.locals.userId,
      patientId: req.params.patientId,
    })
    if (result.isLeft()) throw result.value

    return res.status(201).json(createdInviteToHttp(result.value))
  }

  preview = async (req: Request<CodeParams>, res: Response) => {
    const result = await this.previewInvite.execute({ code: req.params.code })
    if (result.isLeft()) throw result.value

    const { invite, patient, createdBy } = result.value
    return res.status(200).json({
      kind: invite.kind,
      expiresAt: invite.expiresAt.toISOString(),
      patient: {
        name: patient.name,
        species: patient.species,
        breed: patient.breed,
      },
      createdBy,
      // O convite de dono mostra para qual e-mail foi, com parte escondida
      sentTo:
        invite.kind === 'owner' && patient.guardian
          ? maskEmail(patient.guardian.email)
          : null,
    })
  }

  accept = async (
    req: Request<CodeParams, unknown, { confirm?: unknown } | undefined>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.acceptInvite.execute({
      code: req.params.code,
      userId: res.locals.userId,
      userType: res.locals.userType,
      userEmail: res.locals.userEmail,
      confirmed: req.body?.confirm === true,
    })
    if (result.isLeft()) throw result.value

    return res.status(200).json(result.value)
  }
}
