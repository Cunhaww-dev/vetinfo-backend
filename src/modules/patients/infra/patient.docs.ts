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
  registerPatientSchema,
  updatePatientSchema,
} from '../patient.schema.ts'
import { bodyConditionScaleSchema } from '../../../shared/docs/body-condition-scale.ts'

const nameRef = (example: string) =>
  z.object({ id: uuid, name: z.string().meta({ example }) })

const patientSchema = z
  .object({
    id: uuid,
    guardianId: uuid
      .nullable()
      .meta({ description: 'null = sem tutor (ONG, resgate)' }),
    breedId: uuid,
    breed: nameRef('Labrador'),
    species: nameRef('Cão')
      .extend({ bodyConditionScale: bodyConditionScaleSchema })
      .meta({ description: 'Vem pela raça, com a escala do escore corporal' }),
    name: z.string().meta({ example: 'Rex' }),
    sex: z.enum(['male', 'female']),
    neutered: z.boolean(),
    coatColor: z.string().nullable().meta({ example: 'Caramelo' }),
    birthDate: z.iso.date().meta({ example: '2020-05-31' }),
    microchip: z.string().nullable(),
    photoUrl: z.string().nullable().meta({
      example: '/patients/8641c516-3785-4f9f-bb2d-5a74479ce583/photo?v=1f2e3d',
      description: 'Rota da foto (pede a sessão). null = sem foto',
    }),
    createdAt: z.iso.datetime().meta({ description: 'Data do cadastro' }),
    hasOwnerAccount: z.boolean().meta({
      description: 'O tutor tem conta no VetInfo e é dono do pet',
    }),
  })
  .meta({ id: 'Patient' })

const changeValue = z.union([z.string(), z.boolean()]).nullable()

export const patientChangeSchema = z
  .object({
    id: uuid,
    changedAt: z.iso.datetime(),
    user: z.object({
      id: uuid,
      name: z.string().meta({ example: 'Dra. Ana' }),
      crmv: z.string().nullable().meta({ example: 'SP12345' }),
    }),
    changes: z.array(
      z.object({
        field: z.enum([
          'name',
          'sex',
          'neutered',
          'coatColor',
          'birthDate',
          'microchip',
          'breed',
          'guardianId',
          'photo',
        ]),
        from: changeValue,
        to: changeValue.meta({
          description:
            'A raça vai pelo nome, a data como AAAA-MM-DD, a foto como true ou false',
        }),
      }),
    ),
  })
  .meta({ id: 'PatientChange' })

const patientParams = { path: z.object({ patientId: uuid }) }
const notFound = error(
  'Paciente não existe ou é de outro usuário (PATIENT_NOT_FOUND)',
)
const breedOrGuardianNotFound = error(
  'Raça não existe (BREED_NOT_FOUND) ou tutor não existe (GUARDIAN_NOT_FOUND)',
)
const microchipInUse = error(
  'Outro paciente deste usuário já tem o microchip (MICROCHIP_ALREADY_IN_USE)',
)
const invalidBirthDate = error(
  'Data de nascimento no futuro (INVALID_BIRTH_DATE)',
)

export const patientPaths: ZodOpenApiPathsObject = {
  '/patients': {
    post: {
      tags: ['Patients'],
      operationId: 'registerPatient',
      summary: 'Cria um paciente',
      description: 'A espécie vem pela raça. O tutor é opcional.',
      requestBody: {
        content: { 'application/json': { schema: registerPatientSchema } },
      },
      responses: {
        '201': json('Paciente criado', patientSchema),
        '400': badRequest,
        '401': unauthorized,
        '404': breedOrGuardianNotFound,
        '409': microchipInUse,
        '422': invalidBirthDate,
      },
    },
    get: {
      tags: ['Patients'],
      operationId: 'listPatients',
      summary: 'Lista os pacientes do usuário',
      requestParams: {
        query: z.object({
          guardianId: uuid
            .optional()
            .meta({ description: 'Só os pacientes deste tutor' }),
        }),
      },
      responses: {
        '200': json('Os pacientes, por nome', z.array(patientSchema)),
        '401': unauthorized,
      },
    },
  },
  '/patients/{patientId}': {
    get: {
      tags: ['Patients'],
      operationId: 'getPatient',
      summary: 'Mostra um paciente',
      requestParams: patientParams,
      responses: {
        '200': json('O paciente', patientSchema),
        '401': unauthorized,
        '404': notFound,
      },
    },
    patch: {
      tags: ['Patients'],
      operationId: 'updatePatient',
      summary: 'Muda um paciente',
      description:
        'Campo ausente não muda. `null` apaga o campo. O nascimento não aceita `null`.',
      requestParams: patientParams,
      requestBody: {
        content: { 'application/json': { schema: updatePatientSchema } },
      },
      responses: {
        '200': json('O paciente atualizado', patientSchema),
        '400': badRequest,
        '401': unauthorized,
        '404': error(
          'Paciente, raça ou tutor não existe (PATIENT_NOT_FOUND, BREED_NOT_FOUND, GUARDIAN_NOT_FOUND)',
        ),
        '409': microchipInUse,
        '422': invalidBirthDate,
      },
    },
    delete: {
      tags: ['Patients'],
      operationId: 'deletePatient',
      summary: 'Apaga um paciente (soft delete)',
      description:
        'O paciente some do app com os atendimentos, vacinas, medicações e anexos dele. Os dados ficam no banco (soft delete). Os códigos de compartilhamento ativos que mostram o paciente são revogados. O microchip fica livre para um cadastro novo. Não tem volta pela API.',
      requestParams: patientParams,
      responses: {
        '204': { description: 'Paciente apagado' },
        '401': unauthorized,
        '404': error(
          'Paciente não existe, é de outro usuário, tem tutor dono ou já foi apagado (PATIENT_NOT_FOUND)',
        ),
      },
    },
  },
  '/patients/{patientId}/changes': {
    get: {
      tags: ['Patients'],
      operationId: 'listPatientChanges',
      summary: 'Histórico de mudanças nos dados do pet',
      description:
        'Cada edição dos dados (e da foto), com quem mudou e quando. O mais novo primeiro. Quem tem acesso ao pet vê as mudanças de todos os vets.',
      requestParams: patientParams,
      responses: {
        '200': json('As mudanças', z.array(patientChangeSchema)),
        '401': unauthorized,
        '404': notFound,
      },
    },
  },
  '/patients/{patientId}/photo': {
    put: {
      tags: ['Patients'],
      operationId: 'changePatientPhoto',
      summary: 'Envia ou troca a foto do paciente',
      description:
        'Corpo em `multipart/form-data`, com a imagem no campo `file`. JPEG, PNG ou WEBP, até 5 MB. A foto antiga é apagada.',
      requestParams: patientParams,
      requestBody: {
        content: {
          'multipart/form-data': {
            schema: z.object({ file: z.string().meta({ format: 'binary' }) }),
          },
        },
      },
      responses: {
        '200': json('O paciente com o photoUrl novo', patientSchema),
        '400': error('Sem arquivo no campo file (FILE_REQUIRED)'),
        '401': unauthorized,
        '404': notFound,
        '413': error('Imagem maior que 5 MB (FILE_TOO_LARGE)'),
        '422': error('Não é JPEG, PNG nem WEBP (INVALID_PHOTO_TYPE)'),
      },
    },
    get: {
      tags: ['Patients'],
      operationId: 'getPatientPhoto',
      summary: 'Mostra a foto do paciente',
      requestParams: patientParams,
      responses: {
        '200': {
          description: 'A imagem',
          content: {
            'image/*': { schema: z.string().meta({ format: 'binary' }) },
          },
        },
        '401': unauthorized,
        '404': error(
          'Paciente não existe (PATIENT_NOT_FOUND) ou não tem foto (PHOTO_NOT_FOUND)',
        ),
      },
    },
    delete: {
      tags: ['Patients'],
      operationId: 'removePatientPhoto',
      summary: 'Apaga a foto do paciente',
      requestParams: patientParams,
      responses: {
        '200': json('O paciente sem foto', patientSchema),
        '401': unauthorized,
        '404': notFound,
      },
    },
  },
}
