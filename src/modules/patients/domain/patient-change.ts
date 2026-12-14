import type { Patient } from './patient-entity.ts'

// O campo que mudou, com o valor de antes e o de depois, do jeito que a tela mostra.
// A raça vai pelo nome. A data vai como "2020-05-31". A foto vai como true ou false (tem foto?).
export type PatientField =
  | 'name'
  | 'sex'
  | 'neutered'
  | 'coatColor'
  | 'birthDate'
  | 'microchip'
  | 'breed'
  | 'guardianId'
  | 'photo'

type Value = string | boolean | null

export type PatientFieldChange = { field: PatientField; from: Value; to: Value }

// Quem mudou e o que mudou, numa escrita só com o pet
export type PatientChangeRecord = {
  userId: string
  changes: PatientFieldChange[]
}

// Uma linha do histórico, já com o nome de quem mudou
export type PatientChange = {
  id: string
  changedAt: Date
  user: { id: string; name: string; crmv: string | null }
  changes: PatientFieldChange[]
}

const day = (date: Date) => date.toISOString().slice(0, 10)

const VALUES: Record<PatientField, (patient: Patient) => Value> = {
  name: (p) => p.name,
  sex: (p) => p.sex,
  neutered: (p) => p.neutered,
  coatColor: (p) => p.coatColor,
  birthDate: (p) => day(p.birthDate),
  microchip: (p) => p.microchip,
  breed: (p) => p.breed.name,
  guardianId: (p) => p.guardianId,
  photo: (p) => p.photoKey !== null,
}

// Só os campos que mudaram de verdade. Mandar o mesmo valor não vira histórico.
export function diffPatient(
  before: Patient,
  after: Patient,
): PatientFieldChange[] {
  const fields = Object.keys(VALUES) as PatientField[]
  return fields.flatMap((field) => {
    const from = VALUES[field](before)
    const to = VALUES[field](after)
    // A raça pode trocar por outra com o mesmo nome (outra espécie)
    const same =
      field === 'breed' ? before.breed.id === after.breed.id : from === to
    return same ? [] : [{ field, from, to }]
  })
}
