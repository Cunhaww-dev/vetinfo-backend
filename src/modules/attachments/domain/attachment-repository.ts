import type { Attachment } from './attachment-entity.ts'

// Catálogo global, igual às espécies. Só leitura.
export type AttachmentType = { id: string; name: string }

// Toda busca recebe o userId. A leitura traz os anexos de todos os autores, nos
// pets que o usuário pode ver. Mudar é só para o autor.
export interface AttachmentRepository {
  create(attachment: Attachment): Promise<void>
  findById(id: string, userId: string): Promise<Attachment | null>
  listByVisit(visitId: string, userId: string): Promise<Attachment[]>
  listByPatient(patientId: string, userId: string): Promise<Attachment[]>
  visitExists(visitId: string, userId: string): Promise<boolean>
  // O autor do atendimento, ou null se o usuário não vê o atendimento
  findVisitAuthor(visitId: string, userId: string): Promise<string | null>
  patientExists(patientId: string, userId: string): Promise<boolean>
  listTypes(): Promise<AttachmentType[]>
  typeExists(typeId: string): Promise<boolean>
  // Só o autor. false = não existe, é de outro usuário ou já foi apagado
  softDelete(id: string, userId: string): Promise<boolean>
}
