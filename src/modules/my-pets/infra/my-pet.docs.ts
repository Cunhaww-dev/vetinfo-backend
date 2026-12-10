import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  error,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'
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

export const myPetPaths: ZodOpenApiPathsObject = {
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
