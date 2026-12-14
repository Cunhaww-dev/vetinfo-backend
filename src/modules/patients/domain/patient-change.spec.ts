import { describe, expect, it } from 'vitest'
import { diffPatient } from './patient-change.ts'
import { Patient, type PatientBreed } from './patient-entity.ts'

const species = {
  id: 's1',
  name: 'Cão',
  bodyConditionScale: '1-9' as const,
}
const srd: PatientBreed = { id: 'b1', name: 'SRD', species }
const lab: PatientBreed = { id: 'b2', name: 'Labrador', species }

const thor = Patient.restore({
  id: 'p1',
  userId: 'vet-a',
  guardianId: null,
  breed: srd,
  name: 'Thor',
  sex: 'male',
  neutered: false,
  coatColor: null,
  birthDate: new Date('2020-01-01'),
  microchip: null,
  photoKey: null,
  createdAt: new Date('2026-01-01'),
})

describe('diffPatient', () => {
  it('lista só o que mudou, com o antes e o depois', () => {
    const after = thor.update({
      coatColor: 'Caramelo',
      breed: lab,
      name: 'Thor',
    })
    expect(after.isRight()).toBe(true)

    expect(diffPatient(thor, after.value as Patient)).toEqual([
      { field: 'coatColor', from: null, to: 'Caramelo' },
      { field: 'breed', from: 'SRD', to: 'Labrador' },
    ])
  })

  it('a data vai como dia, e a foto como tem ou não tem', () => {
    const after = (
      thor.update({ birthDate: new Date('2019-06-15') }).value as Patient
    ).changePhoto('patients/vet-a/p1-x')

    expect(diffPatient(thor, after)).toEqual([
      { field: 'birthDate', from: '2020-01-01', to: '2019-06-15' },
      { field: 'photo', from: false, to: true },
    ])
  })

  it('sem mudança, a lista fica vazia', () => {
    expect(diffPatient(thor, thor.update({}).value as Patient)).toEqual([])
  })
})
