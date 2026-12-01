import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'
import { markReadSchema } from '../notification.schema.ts'

const notificationSchema = z
  .object({
    id: z.string().meta({
      example: 'vaccine-due:8641c516-3785-4f9f-bb2d-5a74479ce583:2026-12-05',
      description: 'Chave estável. A mesma dose gera sempre o mesmo id',
    }),
    kind: z.enum(['vaccine-due']),
    vaccine: z.object({ id: uuid, name: z.string().meta({ example: 'V10' }) }),
    patient: z.object({ id: uuid, name: z.string().meta({ example: 'Thor' }) }),
    dueAt: z.iso.datetime(),
    overdue: z.boolean(),
    read: z.boolean(),
  })
  .meta({ id: 'Notification' })

export const notificationPaths: ZodOpenApiPathsObject = {
  '/notifications': {
    get: {
      tags: ['Notifications'],
      operationId: 'listNotifications',
      summary: 'Notificações do usuário',
      description:
        'Doses de vacina atrasadas ou que vencem em até 7 dias, da mais perto para a mais longe. `read` diz se o usuário já leu.',
      responses: {
        '200': json('As notificações', z.array(notificationSchema)),
        '401': unauthorized,
      },
    },
  },
  '/notifications/read': {
    post: {
      tags: ['Notifications'],
      operationId: 'markNotificationsRead',
      summary: 'Marca notificações como lidas',
      description: 'Um id que não existe agora é ignorado.',
      requestBody: {
        content: { 'application/json': { schema: markReadSchema } },
      },
      responses: {
        '204': { description: 'Marcadas' },
        '400': badRequest,
        '401': unauthorized,
      },
    },
  },
  '/notifications/read-all': {
    post: {
      tags: ['Notifications'],
      operationId: 'markAllNotificationsRead',
      summary: 'Marca todas as notificações de agora como lidas',
      responses: {
        '204': { description: 'Marcadas' },
        '401': unauthorized,
      },
    },
  },
}
