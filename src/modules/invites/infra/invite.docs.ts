import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  error,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'

const kind = z.enum(['owner', 'vet']).meta({
  description:
    'owner = o vet convida o tutor para ser o dono do pet (vale 7 dias). vet = o tutor dá acesso ao pet para um vet (QR code, vale 30 minutos)',
})

export const createdInviteSchema = z
  .object({
    id: uuid,
    kind,
    code: z.string().meta({
      example: 'K7MXQ2PA9R',
      description:
        'Aparece só nesta resposta. O banco guarda o hash. O front monta o link e o QR com ele',
    }),
    expiresAt: z.iso.datetime(),
    sentTo: z.email().optional().meta({
      example: 'marina@exemplo.com',
      description:
        'Só no convite de dono: o e-mail do tutor que recebeu o convite',
    }),
  })
  .meta({ id: 'CreatedInvite' })

const codeParams = {
  path: z.object({ code: z.string().meta({ example: 'K7MXQ2PA9R' }) }),
}

const notAvailable = error(
  'Convite não existe (INVITE_NOT_FOUND, 404) ou já foi usado, revogado ou venceu (INVITE_NOT_AVAILABLE, 410)',
)

export const invitePaths: ZodOpenApiPathsObject = {
  '/patients/{patientId}/invites': {
    post: {
      tags: ['Invites'],
      operationId: 'createOwnerInvite',
      summary: 'O vet convida o tutor para ser o dono do pet',
      description:
        'Qualquer vet com acesso ao pet convida. O convite novo revoga o anterior. O convite vai por e-mail para o tutor cadastrado no pet, e só a conta com esse e-mail aceita.',
      requestParams: { path: z.object({ patientId: uuid }) },
      responses: {
        '201': json('O convite, com o código aberto', createdInviteSchema),
        '422': error(
          'O pet não tem tutor com e-mail (GUARDIAN_EMAIL_REQUIRED)',
        ),
        '401': unauthorized,
        '403': error('A conta não é de vet (WRONG_ACCOUNT_TYPE)'),
        '404': error('Pet não existe ou sem acesso (PATIENT_NOT_FOUND)'),
        '409': error('O pet já tem um tutor com conta (PATIENT_ALREADY_OWNED)'),
      },
    },
  },
  '/me/pets/{patientId}/invites': {
    post: {
      tags: ['Invites'],
      operationId: 'createVetInvite',
      summary: 'O tutor gera o QR code para o vet',
      description:
        'O vet que ler o QR (ou digitar o código) ganha acesso ao pet. Vale 30 minutos e uma vez. O QR novo revoga o anterior. Só a conta de vet profissional aceita.',
      requestParams: { path: z.object({ patientId: uuid }) },
      responses: {
        '201': json('O convite, com o código aberto', createdInviteSchema),
        '401': unauthorized,
        '403': error('A conta não é de tutor (WRONG_ACCOUNT_TYPE)'),
        '404': error(
          'O pet não existe ou é de outro tutor (PATIENT_NOT_FOUND)',
        ),
      },
    },
  },
  '/invites/{code}': {
    get: {
      tags: ['Invites'],
      operationId: 'previewInvite',
      summary: 'Mostra o convite (rota pública)',
      description:
        'A tela do convite mostra o pet e quem convidou antes do login.',
      security: [],
      requestParams: codeParams,
      responses: {
        '200': json(
          'O convite',
          z.object({
            kind,
            expiresAt: z.iso.datetime(),
            patient: z.object({
              name: z.string().meta({ example: 'Thor' }),
              species: z.string().meta({ example: 'Cão' }),
              breed: z.string().meta({ example: 'SRD' }),
            }),
            createdBy: z.object({
              name: z.string().meta({ example: 'Dra. Ana' }),
              crmv: z.string().nullable().meta({ example: 'SP12345' }),
            }),
            sentTo: z.string().nullable().meta({
              example: 'ma***@exemplo.com',
              description:
                'Convite de dono: o e-mail que recebeu, com parte escondida. O tutor entra com ele',
            }),
          }),
        ),
        '404': notAvailable,
        '410': notAvailable,
      },
    },
  },
  '/invites/{code}/accept': {
    post: {
      tags: ['Invites'],
      operationId: 'acceptInvite',
      summary: 'Aceita o convite',
      description:
        'owner: só a conta de tutor com o e-mail do convite aceita, e só com confirm = true (o tutor confirma que o pet é dele e aceita o acesso do vet). Ela vira dona do pet. vet: só a conta de vet (profissional) aceita, e ganha acesso ao pet. O convite serve uma vez.',
      requestParams: codeParams,
      requestBody: {
        content: {
          'application/json': {
            schema: z.object({
              confirm: z.boolean().optional().meta({
                description:
                  'Convite de dono: true = "este pet é meu e aceito o acesso do vet"',
              }),
            }),
          },
        },
      },
      responses: {
        '200': json('O que o convite fez', z.object({ kind, patientId: uuid })),
        '422': error('Falta confirmar o pet (INVITE_CONFIRMATION_REQUIRED)'),
        '401': unauthorized,
        '403': error(
          'O tipo da conta não aceita este convite (WRONG_ACCOUNT_TYPE) ou o convite foi para outro e-mail (INVITE_EMAIL_MISMATCH)',
        ),
        '404': notAvailable,
        '409': error('O pet já tem outro dono (PATIENT_ALREADY_OWNED)'),
        '410': notAvailable,
      },
    },
  },
}
