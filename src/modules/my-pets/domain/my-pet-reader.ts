// O que o tutor lê do pet dele. É só leitura: o tutor não muda o prontuário.

export type PetAccess = {
  id: string
  vet: {
    id: string
    name: string
    crmv: string | null
    clinic: string | null
    city: string | null
    state: string | null
  }
  grantedAt: Date
  grantedBy: { id: string; name: string }
  revokedAt: Date | null
}

export type SummaryMedication = {
  name: string
  dosage: string
  frequency: string
  route: string
  startDate: Date
  endDate: Date | null
  continuousUse: boolean
  stoppedAt: Date | null
  notes: string | null
}

export type SummaryVaccine = {
  name: string
  appliedAt: Date
  nextDoseAt: Date | null
  manufacturer: string | null
  batch: string | null
}

export type SummaryAttachment = {
  id: string
  type: string
  fileName: string
  contentType: string
  sizeBytes: number
  description: string | null
  createdAt: Date
}

// O resumo do atendimento para o tutor (decisão de 08/12): o S e o O do SOAP
// ficam de fora. O diagnóstico (A) e as orientações (P) entram.
export type VisitSummary = {
  id: string
  visitedAt: Date
  type: 'consultation' | 'vaccination'
  finished: boolean
  author: { name: string; crmv: string | null }
  weightKg: number | null
  diagnosis: string | null
  orientations: string | null
  medications: SummaryMedication[]
  vaccines: SummaryVaccine[]
  attachments: SummaryAttachment[]
}

export type PetRecord = {
  visits: VisitSummary[]
  // As vacinas antigas, registradas sem atendimento
  otherVaccines: SummaryVaccine[]
}

export type PetFile = {
  fileName: string
  contentType: string
  storageKey: string
}

export interface MyPetReader {
  // Os ativos primeiro, depois os tirados. O mais novo primeiro.
  listAccesses(patientId: string): Promise<PetAccess[]>
  // false = o acesso não existe, é de outro pet ou já foi tirado
  revokeAccess(patientId: string, accessId: string): Promise<boolean>
  record(patientId: string): Promise<PetRecord>
  findAttachment(
    patientId: string,
    attachmentId: string,
  ): Promise<PetFile | null>
}
