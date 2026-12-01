import { describe, expect, it } from 'vitest'
import { Medication } from './medication-entity.ts'

const DAY_MS = 24 * 60 * 60 * 1000
const day = (offset: number) =>
  new Date(new Date(Date.now() + offset * DAY_MS).toISOString().slice(0, 10))

const create = (continuousUse: boolean) =>
  Medication.create({
    userId: 'user-1',
    visitId: 'visit-1',
    name: 'Fenobarbital',
    dosage: '2,5 mg/kg',
    frequency: '12/12h',
    route: 'oral',
    startDate: day(-30),
    continuousUse,
  }).value as Medication

describe('Encerrar o uso contínuo', () => {
  it('encerra no dia escolhido, deixa de ser ativa e não muda a prescrição', () => {
    const medication = create(true)
    const result = medication.stop(day(-2))

    expect(result.isRight()).toBe(true)
    const stopped = result.value as Medication
    expect(stopped.stoppedAt).toEqual(day(-2))
    expect(stopped.active).toBe(false)
    expect(stopped.endDate).toBeNull()
    expect(stopped.dosage).toBe('2,5 mg/kg')
  })

  it('não encerra o que não é de uso contínuo', () => {
    expect(create(false).stop(day(0)).value).toMatchObject({
      code: 'MEDICATION_NOT_CONTINUOUS',
    })
  })

  it('não encerra duas vezes', () => {
    const stopped = create(true).stop(day(0)).value as Medication
    expect(stopped.stop(day(0)).value).toMatchObject({
      code: 'MEDICATION_ALREADY_STOPPED',
    })
  })

  it('recusa data antes do início ou no futuro', () => {
    const medication = create(true)
    expect(medication.stop(day(-31)).value).toMatchObject({
      code: 'INVALID_STOP_DATE',
    })
    expect(medication.stop(day(1)).value).toMatchObject({
      code: 'INVALID_STOP_DATE',
    })
  })

  it('a edição não apaga o encerramento', () => {
    const stopped = create(true).stop(day(0)).value as Medication
    const edited = stopped.update({ notes: 'Parou por conta própria' })
      .value as Medication
    expect(edited.stoppedAt).toEqual(day(0))
  })
})
