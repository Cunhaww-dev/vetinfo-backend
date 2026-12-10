import type { PatientChange, PatientChangeRecord } from './patient-change.ts'
import type { Patient, PatientBreed } from './patient-entity.ts'

type ListPatientsFilters = {
  guardianId?: string | undefined
}

// Toda busca recebe o userId. O findById e o listByUser trazem os pets que o
// usuário pode ver (patient_accesses). O resto olha só o que ele cadastrou.
export interface PatientRepository {
  create(patient: Patient): Promise<void>
  // Com o change, o histórico é gravado junto, na mesma transação
  update(patient: Patient, change?: PatientChangeRecord): Promise<void>
  // O mais novo primeiro
  listChanges(patientId: string): Promise<PatientChange[]>
  findById(id: string, userId: string): Promise<Patient | null>
  listByUser(userId: string, filters: ListPatientsFilters): Promise<Patient[]>
  findBreed(breedId: string): Promise<PatientBreed | null>
  guardianExists(guardianId: string, userId: string): Promise<boolean>
  // exceptId: na edição, o próprio paciente não conta
  microchipInUse(
    microchip: string,
    userId: string,
    exceptId?: string,
  ): Promise<boolean>
  // Apaga o paciente e revoga os códigos ativos dele, juntos.
  // Só quem cadastrou apaga, e só se o pet não tem tutor dono.
  // false = não existe, é de outro usuário, tem dono ou já foi apagado
  softDelete(id: string, userId: string): Promise<boolean>
}
