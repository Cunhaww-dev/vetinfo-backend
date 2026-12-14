import { Router } from 'express'
import { deliver, frontendUrl } from '../../../shared/email/email.ts'
import { accessRequestEmail } from '../../../shared/email/invite-emails.ts'
import {
  ensureGuardian,
  ensureVet,
} from '../../../shared/http/ensure-authenticated.middleware.ts'
import { validateBody } from '../../../shared/http/validate-body.middleware.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import {
  ApproveAccessRequest,
  DeclineAccessRequest,
} from '../application/answer-access-request.usecase.ts'
import { CancelAccessRequest } from '../application/cancel-access-request.usecase.ts'
import { RequestAccess } from '../application/request-access.usecase.ts'
import {
  approveAccessRequestSchema,
  requestAccessSchema,
} from '../access-request.schema.ts'
import { AccessRequestController } from './access-request.controller.ts'
import { PrismaAccessRequestRepository } from './prisma-access-request.repository.ts'

const requests = new PrismaAccessRequestRepository(prisma)

const controller = new AccessRequestController(
  requests,
  new RequestAccess(requests, (mail) =>
    deliver(
      accessRequestEmail({ ...mail, link: `${frontendUrl}/tutor/pedidos` }),
    ),
  ),
  new CancelAccessRequest(requests),
  new ApproveAccessRequest(requests),
  new DeclineAccessRequest(requests),
)

export const accessRequestRouter = Router()

// O vet pede, lista e cancela os pedidos dele
accessRequestRouter.post(
  '/access-requests',
  ensureVet,
  validateBody(requestAccessSchema),
  controller.create,
)
accessRequestRouter.get('/access-requests', ensureVet, controller.listSent)
accessRequestRouter.delete(
  '/access-requests/:requestId',
  ensureVet,
  controller.cancel,
)

// O tutor vê os pedidos para o e-mail dele e responde
accessRequestRouter.get(
  '/me/access-requests',
  ensureGuardian,
  controller.listReceived,
)
accessRequestRouter.post(
  '/me/access-requests/:requestId/approve',
  ensureGuardian,
  validateBody(approveAccessRequestSchema),
  controller.approve,
)
accessRequestRouter.post(
  '/me/access-requests/:requestId/decline',
  ensureGuardian,
  controller.decline,
)
