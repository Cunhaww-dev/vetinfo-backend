import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  error,
  json,
  unauthorized,
  uuid,
  notTheAuthor,
} from '../../../shared/docs/responses.ts'
import { MEDICATION_ROUTES } from '../domain/medication-entity.ts'
import {
  patientMedicationsQuerySchema,
  registerMedicationSchema,
  stopMedicationSchema,
  updateMedicationSchema,
} from '../medication.schema.ts'

const medicationSchema = z
  .object({
    id: uuid,
    userId: uuid.meta({
      description:
        'O autor. Só ele muda o registro: o front esconde os botões quando não é o usuário logado',
    }),
    visitId: uuid,
    name: z.string().meta({ example: 'Amoxicilina' }),
    dosage: z.string().meta({ example: '10 mg/kg' }),
    frequency: z.string().meta({ example: 'A cada 12 horas' }),
    route: z
      .enum(MEDICATION_ROUTES)
      .meta({ description: 'Via de administração' }),
    startDate: z.iso.date().meta({ example: '2026-11-19' }),
    endDate: z.iso
      .date()
      .nullable()
      .meta({ example: '2026-11-26', description: 'null = sem término' }),
    continuousUse: z.boolean().meta({ description: 'Uso contínuo' }),
    stoppedAt: z.iso.date().nullable().meta({
      example: '2026-12-01',
      description: 'O dia em que o uso contínuo foi encerrado. null = não foi',
    }),
    active: z.boolean().meta({
      description:
        'Calculado: não foi encerrada, e não tem término ou o término é hoje ou depois',
    }),
    notes: z.string().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Medication' })

const visitParams = { path: z.object({ visitId: uuid }) }
const visitNotFound = error(
  'Atendimento não existe ou é de outro usuário (VISIT_NOT_FOUND)',
)
const invalidDates = error('Término antes do início (INVALID_MEDICATION_DATES)')

export const medicationPaths: ZodOpenApiPathsObject = {
  '/visits/{visitId}/medications': {
    post: {
      tags: ['Medications'],
      operationId: 'registerMedication',
      summary: 'Prescreve uma medicação no atendimento',
      description:
        'Sem `startDate`, a medicação começa no dia do atendimento. Sem `endDate`, ela fica ativa até alguém pôr a data de término.',
      requestParams: visitParams,
      requestBody: {
        content: { 'application/json': { schema: registerMedicationSchema } },
      },
      responses: {
        '201': json('Medicação criada', medicationSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': notTheAuthor,
        '404': visitNotFound,
        '409': error(
          'O atendimento já foi finalizado e não muda mais (VISIT_FINISHED)',
        ),
        '422': invalidDates,
      },
    },
    get: {
      tags: ['Medications'],
      operationId: 'listVisitMedications',
      summary: 'Medicações do atendimento',
      requestParams: visitParams,
      responses: {
        '200': json(
          'As medicações, da mais nova à mais antiga',
          z.array(medicationSchema),
        ),
        '401': unauthorized,
        '404': visitNotFound,
      },
    },
  },
  '/patients/{patientId}/medications': {
    get: {
      tags: ['Medications'],
      operationId: 'listPatientMedications',
      summary: 'Histórico de medicações do paciente',
      description: 'Junta as medicações de todos os atendimentos do paciente.',
      requestParams: {
        path: z.object({ patientId: uuid }),
        query: patientMedicationsQuerySchema,
      },
      responses: {
        '200': json(
          'As medicações, da mais nova à mais antiga',
          z.array(medicationSchema),
        ),
        '401': unauthorized,
        '404': error(
          'Paciente não existe ou é de outro usuário (PATIENT_NOT_FOUND)',
        ),
      },
    },
  },
  '/medications/{medicationId}': {
    delete: {
      tags: ['Medications'],
      operationId: 'deleteMedication',
      summary: 'Apaga uma medicação (soft delete)',
      description:
        'A medicação some do app e do compartilhamento. Fica no banco (soft delete). Só sai a medicação de um atendimento em andamento.',
      requestParams: { path: z.object({ medicationId: uuid }) },
      responses: {
        '204': { description: 'Medicação apagada' },
        '401': unauthorized,
        '403': notTheAuthor,
        '404': error(
          'Medicação não existe, é de outro usuário ou já foi apagada (MEDICATION_NOT_FOUND)',
        ),
        '409': error(
          'O atendimento já foi finalizado e não muda mais (VISIT_FINISHED)',
        ),
      },
    },
    patch: {
      tags: ['Medications'],
      operationId: 'updateMedication',
      summary: 'Muda uma medicação',
      description:
        'Campo ausente não muda. `endDate` e `notes` aceitam `null`. Para encerrar um uso contínuo, use `POST /medications/{medicationId}/stop`.',
      requestParams: { path: z.object({ medicationId: uuid }) },
      requestBody: {
        content: { 'application/json': { schema: updateMedicationSchema } },
      },
      responses: {
        '200': json('A medicação atualizada', medicationSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': notTheAuthor,
        '404': error(
          'Medicação não existe ou é de outro usuário (MEDICATION_NOT_FOUND)',
        ),
        '409': error(
          'O atendimento já foi finalizado e não muda mais (VISIT_FINISHED)',
        ),
        '422': invalidDates,
      },
    },
  },
  '/medications/{medicationId}/stop': {
    post: {
      tags: ['Medications'],
      operationId: 'stopMedication',
      summary: 'Encerra o uso contínuo',
      description:
        'Grava o dia em que o paciente parou. A prescrição não muda. Funciona mesmo com o atendimento finalizado. Sem `stoppedAt`, vale hoje.',
      requestParams: { path: z.object({ medicationId: uuid }) },
      requestBody: {
        content: { 'application/json': { schema: stopMedicationSchema } },
      },
      responses: {
        '200': json('A medicação encerrada', medicationSchema),
        '400': badRequest,
        '401': unauthorized,
        '403': notTheAuthor,
        '404': error(
          'Medicação não existe ou é de outro usuário (MEDICATION_NOT_FOUND)',
        ),
        '409': error('O uso já foi encerrado (MEDICATION_ALREADY_STOPPED)'),
        '422': error(
          'Não é de uso contínuo (MEDICATION_NOT_CONTINUOUS), ou a data é antes do início ou no futuro (INVALID_STOP_DATE)',
        ),
      },
    },
  },
}
