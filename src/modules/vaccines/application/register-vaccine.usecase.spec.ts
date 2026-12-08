import { describe, expect, it } from 'vitest'
import type { VaccineRepository } from '../domain/vaccine-repository.ts'
import { RegisterVaccine } from './register-vaccine.usecase.ts'

// Só o que o RegisterVaccine usa: o paciente, o atendimento e salvar
const setup = (finished: boolean) => {
  let saved = false
  const repo = {
    findPatient: async () => ({
      id: 'thor',
      birthDate: new Date('2020-01-01'),
    }),
    findVisit: async () => ({
      id: 'visit-1',
      userId: 'vet-a', // o autor do atendimento
      patientId: 'thor',
      visitedAt: new Date('2026-11-01T10:00:00Z'),
      finishedAt: finished ? new Date('2026-11-01T11:00:00Z') : null,
    }),
    create: async () => {
      saved = true
    },
  } as unknown as VaccineRepository
  const register = () =>
    new RegisterVaccine(repo).execute({
      userId: 'vet-a',
      patientId: 'thor',
      visitId: 'visit-1',
      name: 'V10',
    })
  return { register, saved: () => saved }
}

describe('RegisterVaccine', () => {
  it('não registra vacina num atendimento finalizado', async () => {
    const { register, saved } = setup(true)
    expect((await register()).value).toMatchObject({ code: 'VISIT_FINISHED' })
    expect(saved()).toBe(false)
  })

  it('registra vacina num atendimento em andamento', async () => {
    const { register, saved } = setup(false)
    expect((await register()).isRight()).toBe(true)
    expect(saved()).toBe(true)
  })
})
