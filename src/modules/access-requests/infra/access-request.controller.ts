import type { Request, Response } from 'express'
import type { AuthLocals } from '../../../shared/http/ensure-authenticated.middleware.ts'
import type {
  ApproveAccessRequest,
  DeclineAccessRequest,
} from '../application/answer-access-request.usecase.ts'
import type { CancelAccessRequest } from '../application/cancel-access-request.usecase.ts'
import type { RequestAccess } from '../application/request-access.usecase.ts'
import type {
  AccessRequest,
  ReceivedRequest,
} from '../domain/access-request.ts'
import type { AccessRequestRepository } from '../domain/access-request-repository.ts'

type IdParams = { requestId: string }

const toHttp = (request: AccessRequest) => ({
  id: request.id,
  guardianEmail: request.guardianEmail,
  message: request.message,
  status: request.status,
  createdAt: request.createdAt.toISOString(),
  decidedAt: request.decidedAt?.toISOString() ?? null,
})

// O tutor vê quem pediu. O vet vê o próprio pedido, sem repetir os dados dele.
const receivedToHttp = ({ vet, ...request }: ReceivedRequest) => ({
  ...toHttp(request),
  vet,
})

export class AccessRequestController {
  constructor(
    private readonly requests: AccessRequestRepository,
    private readonly requestAccess: RequestAccess,
    private readonly cancelRequest: CancelAccessRequest,
    private readonly approveRequest: ApproveAccessRequest,
    private readonly declineRequest: DeclineAccessRequest,
  ) {}

  create = async (
    req: Request<unknown, unknown, { email: string; message?: string | null }>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.requestAccess.execute({
      vetId: res.locals.userId,
      email: req.body.email,
      message: req.body.message ?? null,
    })
    if (result.isLeft()) throw result.value
    return res.status(201).json(toHttp(result.value))
  }

  listSent = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const list = await this.requests.listByVet(res.locals.userId)
    return res.status(200).json(list.map(toHttp))
  }

  cancel = async (
    req: Request<IdParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.cancelRequest.execute({
      vetId: res.locals.userId,
      requestId: req.params.requestId,
    })
    if (result.isLeft()) throw result.value
    return res.status(204).send()
  }

  listReceived = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const list = await this.requests.listPendingForEmail(
      res.locals.userEmail.trim().toLowerCase(),
    )
    return res.status(200).json(list.map(receivedToHttp))
  }

  approve = async (
    req: Request<IdParams, unknown, { patientIds: string[] }>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.approveRequest.execute({
      userId: res.locals.userId,
      email: res.locals.userEmail,
      requestId: req.params.requestId,
      patientIds: req.body.patientIds,
    })
    if (result.isLeft()) throw result.value
    return res.status(200).json(result.value)
  }

  decline = async (
    req: Request<IdParams>,
    res: Response<unknown, AuthLocals>,
  ) => {
    const result = await this.declineRequest.execute({
      userId: res.locals.userId,
      email: res.locals.userEmail,
      requestId: req.params.requestId,
    })
    if (result.isLeft()) throw result.value
    return res.status(204).send()
  }
}
