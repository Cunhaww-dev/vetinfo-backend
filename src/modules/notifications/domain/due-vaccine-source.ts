// De onde vêm as doses perto. A porta é daqui; o módulo de vacinas cumpre.
export type DueVaccineItem = {
  vaccineId: string
  name: string
  nextDoseAt: Date
  patient: { id: string; name: string }
}

export interface DueVaccineSource {
  listDue(userId: string, until: Date): Promise<DueVaccineItem[]>
}
