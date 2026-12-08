import type { Medication } from './medication-entity.ts'

// Só o que a medicação precisa saber do atendimento
export type MedicationVisit = {
  id: string
  userId: string // o autor do atendimento
  visitedAt: Date
  finishedAt: Date | null
}

// Toda busca recebe o userId. A leitura traz as medicações de todos os autores,
// nos pets que o usuário pode ver. Mudar é só para o autor.
export interface MedicationRepository {
  create(medication: Medication): Promise<void>
  update(medication: Medication): Promise<void>
  findById(id: string, userId: string): Promise<Medication | null>
  listByVisit(visitId: string, userId: string): Promise<Medication[]>
  listByPatient(patientId: string, userId: string): Promise<Medication[]>
  findVisit(visitId: string, userId: string): Promise<MedicationVisit | null>
  patientExists(patientId: string, userId: string): Promise<boolean>
  // false = não existe, é de outro usuário ou já foi apagado
  softDelete(id: string, userId: string): Promise<boolean>
}
