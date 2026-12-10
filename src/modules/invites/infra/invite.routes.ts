import { Router } from 'express'
import {
  ensureAuthenticated,
  ensureVet,
} from '../../../shared/http/ensure-authenticated.middleware.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import { AcceptInvite } from '../application/accept-invite.usecase.ts'
import { CreateOwnerInvite } from '../application/create-owner-invite.usecase.ts'
import { PreviewInvite } from '../application/preview-invite.usecase.ts'
import { InviteController } from './invite.controller.ts'
import { PrismaInviteRepository } from './prisma-invite.repository.ts'

export const inviteRepository = new PrismaInviteRepository(prisma)

const controller = new InviteController(
  new CreateOwnerInvite(inviteRepository),
  new PreviewInvite(inviteRepository),
  new AcceptInvite(inviteRepository),
)

export const inviteRouter = Router()

// O vet convida o tutor para ser o dono do pet
inviteRouter.post(
  '/patients/:patientId/invites',
  ensureVet,
  controller.createForOwner,
)

// Pública: a tela do convite mostra o pet antes do login
inviteRouter.get('/invites/:code', controller.preview)

// O tipo da conta decide o que o convite faz. O use case confere.
inviteRouter.post(
  '/invites/:code/accept',
  ensureAuthenticated,
  controller.accept,
)
