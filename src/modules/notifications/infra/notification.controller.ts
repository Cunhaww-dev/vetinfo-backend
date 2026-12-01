import type { Request, Response } from 'express'
import type { AuthLocals } from '../../../shared/http/ensure-authenticated.middleware.ts'
import type { ListNotifications } from '../application/list-notifications.usecase.ts'
import type { MarkNotificationsRead } from '../application/mark-notifications-read.usecase.ts'
import type { Notification } from '../domain/notification.ts'

function toHttp(notification: Notification) {
  return { ...notification, dueAt: notification.dueAt.toISOString() }
}

export class NotificationController {
  constructor(
    private readonly listNotifications: ListNotifications,
    private readonly markNotificationsRead: MarkNotificationsRead,
  ) {}

  list = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    const items = await this.listNotifications.execute({
      userId: res.locals.userId,
    })
    return res.status(200).json(items.map(toHttp))
  }

  markRead = async (req: Request, res: Response<unknown, AuthLocals>) => {
    await this.markNotificationsRead.execute({
      userId: res.locals.userId,
      ids: req.body.ids,
    })
    return res.status(204).send()
  }

  markAllRead = async (_req: Request, res: Response<unknown, AuthLocals>) => {
    await this.markNotificationsRead.execute({ userId: res.locals.userId })
    return res.status(204).send()
  }
}
