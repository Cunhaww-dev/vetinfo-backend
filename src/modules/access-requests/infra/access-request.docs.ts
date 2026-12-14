import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  error,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'
import {
  approveAccessRequestSchema,
  requestAccessSchema,
} from '../access-request.schema.ts'

const status = z.enum(['pending', 'approved', 'declined', 'cancelled'])

const requestSchema = z
  .object({
    id: uuid,
    guardianEmail: z.email().meta({ example: 'marina@exemplo.com' }),
    message: z.string().nullable(),
    status,
    createdAt: z.iso.datetime(),
    decidedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'AccessRequest' })

const receivedSchema = requestSchema
  .extend({
    vet: z.object({
      name: z.string().meta({ example: 'Dra. Ana Souza' }),
      crmv: z.string().nullable(),
      clinic: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
    }),
  })
  .meta({ id: 'ReceivedAccessRequest' })

const idParams = { path: z.object({ requestId: uuid }) }
const notFound = error(
  'O pedido não existe, não é desta conta ou já teve resposta (ACCESS_REQUEST_NOT_FOUND)',
)

export const accessRequestPaths: ZodOpenApiPathsObject = {
  '/access-requests': {
    post: {
      tags: ['Access requests'],
      operationId: 'requestAccess',
      summary: 'O vet pede para ver os pets de um tutor',
      description:
        'O pedido vai por e-mail para o tutor e fica guardado pelo e-mail. A resposta é igual com ou sem conta nesse e-mail. O pedido repetido devolve o mesmo, sem outro e-mail.',
      requestBody: {
        content: { 'application/json': { schema: requestAccessSchema } },
      },
      responses: {
        '201': json('O pedido', requestSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': error('A conta não é de vet (WRONG_ACCOUNT_TYPE)'),
        '409': error('Pedidos demais sem resposta (TOO_MANY_PENDING_REQUESTS)'),
      },
    },
    get: {
      tags: ['Access requests'],
      operationId: 'listSentAccessRequests',
      summary: 'Os pedidos que o vet fez',
      responses: {
        '200': json('Os pedidos, do mais novo', z.array(requestSchema)),
        '401': unauthorized,
      },
    },
  },
  '/access-requests/{requestId}': {
    delete: {
      tags: ['Access requests'],
      operationId: 'cancelAccessRequest',
      summary: 'O vet cancela o pedido sem resposta',
      requestParams: idParams,
      responses: {
        '204': { description: 'Cancelado' },
        '401': unauthorized,
        '404': notFound,
      },
    },
  },
  '/me/access-requests': {
    get: {
      tags: ['Access requests'],
      operationId: 'listReceivedAccessRequests',
      summary: 'Os pedidos sem resposta para o e-mail do tutor',
      responses: {
        '200': json('Os pedidos', z.array(receivedSchema)),
        '401': unauthorized,
        '403': error('A conta não é de tutor (WRONG_ACCOUNT_TYPE)'),
      },
    },
  },
  '/me/access-requests/{requestId}/approve': {
    post: {
      tags: ['Access requests'],
      operationId: 'approveAccessRequest',
      summary: 'O tutor aprova e escolhe os pets',
      description:
        'O vet passa a ver os pets escolhidos. O tutor vê e tira o acesso na aba Veterinários do pet.',
      requestParams: idParams,
      requestBody: {
        content: {
          'application/json': { schema: approveAccessRequestSchema },
        },
      },
      responses: {
        '200': json(
          'Os pets liberados',
          z.object({ patientIds: z.array(uuid) }),
        ),
        '400': badRequest,
        '401': unauthorized,
        '404': notFound,
        '422': error('Algum pet não é do tutor (INVALID_PET_SELECTION)'),
      },
    },
  },
  '/me/access-requests/{requestId}/decline': {
    post: {
      tags: ['Access requests'],
      operationId: 'declineAccessRequest',
      summary: 'O tutor recusa o pedido',
      requestParams: idParams,
      responses: {
        '204': { description: 'Recusado' },
        '401': unauthorized,
        '404': notFound,
      },
    },
  },
}
