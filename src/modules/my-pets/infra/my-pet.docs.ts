import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  error,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'
import { patientChangeSchema } from '../../patients/infra/patient.docs.ts'
import { registerMyPetSchema, renameMyPetSchema } from '../my-pet.schema.ts'

const nameRef = (example: string) =>
  z.object({ id: uuid, name: z.string().meta({ example }) })

export const myPetSchema = z
  .object({
    id: uuid,
    name: z.string().meta({ example: 'Thor' }),
    breed: nameRef('SRD'),
    species: nameRef('Cão'),
    sex: z.enum(['male', 'female']),
    neutered: z.boolean(),
    coatColor: z.string().nullable().meta({ example: 'Caramelo' }),
    birthDate: z.iso.date().meta({ example: '2020-05-31' }),
    microchip: z.string().nullable(),
    photoUrl: z.string().nullable().meta({
      example: '/me/pets/8641c516-3785-4f9f-bb2d-5a74479ce583/photo?v=1f2e3d',
    }),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'MyPet' })

export const petParams = { path: z.object({ patientId: uuid }) }
const wrongType = error('A conta não é de tutor (WRONG_ACCOUNT_TYPE)')
const notFound = error(
  'O pet não existe ou é de outro tutor (PATIENT_NOT_FOUND)',
)

const accessId = { path: z.object({ patientId: uuid, accessId: uuid }) }

const accessSchema = z
  .object({
    id: uuid,
    vet: z.object({
      id: uuid,
      name: z.string().meta({ example: 'Dra. Ana' }),
      crmv: z.string().nullable().meta({ example: 'SP12345' }),
      clinic: z.string().nullable().meta({ example: 'Clínica Patas' }),
      city: z.string().nullable(),
      state: z.string().nullable(),
    }),
    grantedAt: z.iso.datetime(),
    grantedBy: z.object({ id: uuid, name: z.string() }).meta({
      description:
        'Quem deu o acesso: o tutor (QR code) ou o vet que cadastrou',
    }),
    revokedAt: z.iso.datetime().nullable(),
    active: z.boolean(),
  })
  .meta({ id: 'PetAccess' })

const vaccineSchema = z.object({
  name: z.string().meta({ example: 'V10' }),
  appliedAt: z.iso.date(),
  nextDoseAt: z.iso.date().nullable(),
  manufacturer: z.string().nullable(),
  batch: z.string().nullable(),
})

const recordSchema = z
  .object({
    visits: z.array(
      z.object({
        id: uuid,
        visitedAt: z.iso.datetime(),
        type: z.enum(['consultation', 'vaccination']),
        finished: z.boolean(),
        author: z.object({
          name: z.string().meta({ example: 'Dra. Ana' }),
          crmv: z.string().nullable(),
        }),
        weightKg: z.number().nullable(),
        diagnosis: z
          .string()
          .nullable()
          .meta({ description: 'O A do SOAP (avaliação)' }),
        orientations: z
          .string()
          .nullable()
          .meta({ description: 'O P do SOAP (plano)' }),
        medications: z.array(
          z.object({
            name: z.string(),
            dosage: z.string(),
            frequency: z.string(),
            route: z.string(),
            startDate: z.iso.date(),
            endDate: z.iso.date().nullable(),
            continuousUse: z.boolean(),
            stoppedAt: z.iso.date().nullable(),
            notes: z.string().nullable(),
          }),
        ),
        vaccines: z.array(vaccineSchema),
        attachments: z.array(
          z.object({
            id: uuid,
            type: z.string().meta({ example: 'Laudo' }),
            fileName: z.string(),
            contentType: z.string(),
            sizeBytes: z.number(),
            description: z.string().nullable(),
            createdAt: z.iso.datetime(),
            url: z.string().meta({ description: 'Rota para baixar o arquivo' }),
          }),
        ),
      }),
    ),
    otherVaccines: z
      .array(vaccineSchema)
      .meta({ description: 'Vacinas antigas, sem atendimento' }),
  })
  .meta({ id: 'PetRecord' })

export const myPetPaths: ZodOpenApiPathsObject = {
  '/me/pets/{patientId}/record': {
    get: {
      tags: ['My pets'],
      operationId: 'getMyPetRecord',
      summary: 'O resumo dos atendimentos do pet',
      description:
        'Os atendimentos de todos os vets, do mais novo para o mais antigo. O S e o O do SOAP ficam de fora: o tutor vê o diagnóstico (A), as orientações (P), as medicações, as vacinas e os anexos.',
      requestParams: petParams,
      responses: {
        '200': json('O resumo', recordSchema),
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
      },
    },
  },
  '/me/pets/{patientId}/attachments/{attachmentId}/file': {
    get: {
      tags: ['My pets'],
      operationId: 'downloadMyPetAttachment',
      summary: 'O tutor baixa um anexo do pet',
      requestParams: {
        path: z.object({ patientId: uuid, attachmentId: uuid }),
      },
      responses: {
        '200': {
          description: 'O arquivo',
          content: {
            'application/octet-stream': {
              schema: z.string().meta({ format: 'binary' }),
            },
          },
        },
        '401': unauthorized,
        '403': wrongType,
        '404': error(
          'O pet não existe (PATIENT_NOT_FOUND) ou o anexo não é dele (ATTACHMENT_NOT_FOUND)',
        ),
      },
    },
  },
  '/me/pets/{patientId}/changes': {
    get: {
      tags: ['My pets'],
      operationId: 'listMyPetChanges',
      summary: 'Quem mudou os dados do pet',
      requestParams: petParams,
      responses: {
        '200': json(
          'As mudanças, a mais nova primeiro',
          z.array(patientChangeSchema),
        ),
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
      },
    },
  },
  '/me/pets/{patientId}/accesses': {
    get: {
      tags: ['My pets'],
      operationId: 'listMyPetAccesses',
      summary: 'Os vets com acesso ao pet',
      description: 'Os ativos primeiro, depois os que o tutor tirou.',
      requestParams: petParams,
      responses: {
        '200': json('Os acessos', z.array(accessSchema)),
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
      },
    },
  },
  '/me/pets/{patientId}/accesses/{accessId}': {
    delete: {
      tags: ['My pets'],
      operationId: 'revokeMyPetAccess',
      summary: 'O tutor tira o acesso de um vet',
      description:
        'O vet deixa de ver o pet. Os atendimentos que ele escreveu continuam com ele (guarda do prontuário, CFMV).',
      requestParams: accessId,
      responses: {
        '204': { description: 'Acesso tirado' },
        '401': unauthorized,
        '403': wrongType,
        '404': error(
          'O pet não existe (PATIENT_NOT_FOUND) ou o acesso não existe ou já foi tirado (ACCESS_NOT_FOUND)',
        ),
      },
    },
  },

  '/me/pets': {
    post: {
      tags: ['My pets'],
      operationId: 'registerMyPet',
      summary: 'O tutor cadastra o próprio pet',
      description:
        'O pet já nasce do tutor. Nenhum vet vê o pet até o tutor dar o acesso pelo QR code.',
      requestBody: {
        content: { 'application/json': { schema: registerMyPetSchema } },
      },
      responses: {
        '201': json('O pet', myPetSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': wrongType,
        '404': error('Raça não existe (BREED_NOT_FOUND)'),
        '422': error('Data de nascimento no futuro (INVALID_BIRTH_DATE)'),
      },
    },
    get: {
      tags: ['My pets'],
      operationId: 'listMyPets',
      summary: 'Os pets do tutor',
      responses: {
        '200': json('Os pets, por nome', z.array(myPetSchema)),
        '401': unauthorized,
        '403': wrongType,
      },
    },
  },
  '/me/pets/{patientId}': {
    get: {
      tags: ['My pets'],
      operationId: 'getMyPet',
      summary: 'Mostra um pet do tutor',
      requestParams: petParams,
      responses: {
        '200': json('O pet', myPetSchema),
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
      },
    },
    patch: {
      tags: ['My pets'],
      operationId: 'renameMyPet',
      summary: 'O tutor muda o nome do pet',
      description:
        'O tutor só muda o nome. Os outros dados são do vet. A mudança entra no histórico.',
      requestParams: petParams,
      requestBody: {
        content: { 'application/json': { schema: renameMyPetSchema } },
      },
      responses: {
        '200': json('O pet', myPetSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
      },
    },
  },
  '/me/pets/{patientId}/photo': {
    put: {
      tags: ['My pets'],
      operationId: 'changeMyPetPhoto',
      summary: 'O tutor envia ou troca a foto do pet',
      description:
        'Corpo em `multipart/form-data`, com a imagem no campo `file`. JPEG, PNG ou WEBP, até 5 MB.',
      requestParams: petParams,
      requestBody: {
        content: {
          'multipart/form-data': {
            schema: z.object({ file: z.string().meta({ format: 'binary' }) }),
          },
        },
      },
      responses: {
        '200': json('O pet com o photoUrl novo', myPetSchema),
        '400': error('Sem arquivo no campo file (FILE_REQUIRED)'),
        '401': unauthorized,
        '403': wrongType,
        '404': notFound,
        '413': error('Imagem maior que 5 MB (FILE_TOO_LARGE)'),
        '422': error('Não é JPEG, PNG nem WEBP (INVALID_PHOTO_TYPE)'),
      },
    },
    get: {
      tags: ['My pets'],
      operationId: 'getMyPetPhoto',
      summary: 'Mostra a foto do pet',
      requestParams: petParams,
      responses: {
        '200': {
          description: 'A imagem',
          content: {
            'image/*': { schema: z.string().meta({ format: 'binary' }) },
          },
        },
        '401': unauthorized,
        '403': wrongType,
        '404': error(
          'O pet não existe (PATIENT_NOT_FOUND) ou não tem foto (PHOTO_NOT_FOUND)',
        ),
      },
    },
  },
}
