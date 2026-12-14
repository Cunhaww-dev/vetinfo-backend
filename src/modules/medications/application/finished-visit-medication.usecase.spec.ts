import { describe, expect, it } from 'vitest'
import { Medication } from '../domain/medication-entity.ts'
import type { MedicationRepository } from '../domain/medication-repository.ts'
import { DeleteMedication } from './delete-medication.usecase.ts'
import { RegisterMedication } from './register-medication.usecase.ts'
import { StopMedication } from './stop-medication.usecase.ts'
import { UpdateMedication } from './update-medication.usecase.ts'

// Só o que os 3 use cases usam: o atendimento, a medicação e salvar
const setup = (finished: boolean) => {
  const medication = Medication.create({
    userId: 'vet-a',
    visitId: 'visit-1',
    name: 'Meloxicam',
    dosage: '0,1 mg/kg',
    frequency: '1x ao dia',
    route: 'oral',
    startDate: new Date('2026-11-01'),
    continuousUse: true,
  }).value as Medication
  let changed = false
  const repo = {
    findVisit: async () => ({
      id: 'visit-1',
      userId: 'vet-a', // o autor do atendimento
      visitedAt: new Date('2026-11-01T10:00:00Z'),
      finishedAt: finished ? new Date('2026-11-01T11:00:00Z') : null,
    }),
    findById: async () => medication,
    create: async () => {
      changed = true
    },
    update: async () => {
      changed = true
    },
    softDelete: async () => {
      changed = true
      return true
    },
  } as unknown as MedicationRepository
  return { repo, medication, changed: () => changed }
}

const prescription = {
  userId: 'vet-a',
  visitId: 'visit-1',
  name: 'Dipirona',
  dosage: '25 mg/kg',
  frequency: '8 em 8 horas',
  route: 'oral' as const,
}

describe('Medicação de atendimento finalizado', () => {
  it('não prescreve num atendimento finalizado', async () => {
    const { repo, changed } = setup(true)
    const result = await new RegisterMedication(repo).execute(prescription)
    expect(result.value).toMatchObject({ code: 'VISIT_FINISHED' })
    expect(changed()).toBe(false)
  })

  it('não edita nem apaga a medicação de um atendimento finalizado', async () => {
    const { repo, medication, changed } = setup(true)
    const ids = { userId: 'vet-a', medicationId: medication.id }

    const updated = await new UpdateMedication(repo).execute({
      ...ids,
      dosage: '0,2 mg/kg',
    })
    const deleted = await new DeleteMedication(repo).execute(ids)

    expect(updated.value).toMatchObject({ code: 'VISIT_FINISHED' })
    expect(deleted.value).toMatchObject({ code: 'VISIT_FINISHED' })
    expect(changed()).toBe(false)
  })

  it('no atendimento em andamento, prescreve, edita e apaga', async () => {
    const { repo, medication } = setup(false)
    const ids = { userId: 'vet-a', medicationId: medication.id }

    expect(
      (await new RegisterMedication(repo).execute(prescription)).isRight(),
    ).toBe(true)
    expect(
      (
        await new UpdateMedication(repo).execute({ ...ids, dosage: '1 mg/kg' })
      ).isRight(),
    ).toBe(true)
    expect((await new DeleteMedication(repo).execute(ids)).isRight()).toBe(true)
  })

  it('outro vet com acesso ao pet não prescreve, edita, encerra nem apaga', async () => {
    const { repo, medication, changed } = setup(false)
    const ids = { userId: 'vet-b', medicationId: medication.id }

    const results = [
      await new RegisterMedication(repo).execute({
        ...prescription,
        userId: 'vet-b',
      }),
      await new UpdateMedication(repo).execute({ ...ids, dosage: '1 mg/kg' }),
      await new StopMedication(repo).execute(ids),
      await new DeleteMedication(repo).execute(ids),
    ]

    for (const result of results)
      expect(result.value).toMatchObject({ code: 'NOT_THE_AUTHOR' })
    expect(changed()).toBe(false)
  })

  it('encerra o uso contínuo mesmo com o atendimento finalizado', async () => {
    const { repo, medication, changed } = setup(true)
    const result = await new StopMedication(repo).execute({
      userId: 'vet-a',
      medicationId: medication.id,
    })
    expect(result.isRight()).toBe(true)
    expect((result.value as Medication).active).toBe(false)
    expect(changed()).toBe(true)
  })
})
