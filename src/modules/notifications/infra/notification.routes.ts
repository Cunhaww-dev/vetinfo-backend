import { Router } from 'express'
import { ensureAuthenticated } from '../../../shared/http/ensure-authenticated.middleware.ts'
import { validateBody } from '../../../shared/http/validate-body.middleware.ts'
import { prisma } from '../../../shared/prisma/client.ts'
import { PrismaVaccineRepository } from '../../vaccines/infra/prisma-vaccine.repository.ts'
import { ListNotifications } from '../application/list-notifications.usecase.ts'
import { MarkNotificationsRead } from '../application/mark-notifications-read.usecase.ts'
import { markReadSchema } from '../notification.schema.ts'
import { NotificationController } from './notification.controller.ts'
import { PrismaNotificationReadRepository } from './prisma-notification-read.repository.ts'

// O repositório de vacinas já sabe listar as doses perto: ele cumpre a porta DueVaccineSource
const reads = new PrismaNotificationReadRepository(prisma)
const list = new ListNotifications(new PrismaVaccineRepository(prisma), reads)
const controller = new NotificationController(
  list,
  new MarkNotificationsRead(list, reads),
)

export const notificationRouter = Router()

notificationRouter.use('/notifications', ensureAuthenticated)
notificationRouter.get('/notifications', controller.list)
notificationRouter.post(
  '/notifications/read',
  validateBody(markReadSchema),
  controller.markRead,
)
notificationRouter.post('/notifications/read-all', controller.markAllRead)
