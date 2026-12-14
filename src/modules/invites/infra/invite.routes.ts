import { Router } from 'express'
import {
  ensureAuthenticated,
  ensureGuardian,
  ensureVet,
} from '../../../shared/http/ensure-authenticated.middleware.ts'
import { deliver, frontendUrl } from '../../../shared/email/email.ts'
import { ownerInviteEmail } from '../../../shared/email/invite-emails.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import { AcceptInvite } from '../application/accept-invite.usecase.ts'
import { CreateOwnerInvite } from '../application/create-owner-invite.usecase.ts'
import { CreateVetInvite } from '../application/create-vet-invite.usecase.ts'
import { PreviewInvite } from '../application/preview-invite.usecase.ts'
import { InviteController } from './invite.controller.ts'
import { PrismaInviteRepository } from './prisma-invite.repository.ts'

export const inviteRepository = new PrismaInviteRepository(prisma)

const controller = new InviteController(
  new CreateOwnerInvite(inviteRepository, ({ code, ...mail }) =>
    deliver(
      ownerInviteEmail({
        ...mail,
        link: `${frontendUrl}/convite/${encodeURIComponent(code)}`,
      }),
    ),
  ),
  new PreviewInvite(inviteRepository),
  new AcceptInvite(inviteRepository),
  new CreateVetInvite(inviteRepository),
)

export const inviteRouter = Router()

// O vet convida o tutor para ser o dono do pet
inviteRouter.post(
  '/patients/:patientId/invites',
  ensureVet,
  controller.createForOwner,
)

// O tutor gera o QR code para o vet da clínica ganhar acesso ao pet
inviteRouter.post(
  '/me/pets/:patientId/invites',
  ensureGuardian,
  controller.createForVet,
)

// Pública: a tela do convite mostra o pet antes do login
inviteRouter.get('/invites/:code', controller.preview)

// O tipo da conta decide o que o convite faz. O use case confere.
inviteRouter.post(
  '/invites/:code/accept',
  ensureAuthenticated,
  controller.accept,
)
