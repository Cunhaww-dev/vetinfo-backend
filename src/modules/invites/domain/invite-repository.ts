import type { InviteKind, PatientInvite } from './invite-entity.ts'

// O pet do convite, do jeito que a tela mostra
export type InvitePatient = {
  id: string
  name: string
  species: string
  breed: string
  ownerId: string | null
  // O tutor que o vet cadastrou. O convite de dono vai para este e-mail.
  guardian: { name: string; email: string } | null
}

export type InvitePreview = {
  invite: PatientInvite
  patient: InvitePatient
  createdBy: { name: string; crmv: string | null }
}

export interface InviteRepository {
  // Nome e CRMV de quem convida, para o e-mail do convite
  findInviter(userId: string): Promise<{ name: string; crmv: string | null }>
  // O pet que o vet vê (patient_accesses). null = não existe ou sem acesso.
  findPatientForVet(
    patientId: string,
    userId: string,
  ): Promise<InvitePatient | null>
  // O pet que é do tutor (ownerId). null = não existe ou é de outro tutor.
  findPatientOfOwner(
    patientId: string,
    userId: string,
  ): Promise<InvitePatient | null>
  // Grava o convite novo e revoga os abertos do mesmo tipo para o pet, juntos:
  // só o último convite vale.
  create(invite: PatientInvite): Promise<void>
  findByCodeHash(codeHash: string): Promise<InvitePreview | null>
  // false = outro pedido usou o convite antes, ou o pet já tem dono
  acceptOwner(invite: PatientInvite, userId: string): Promise<boolean>
  // false = outro pedido usou o convite antes
  acceptVet(invite: PatientInvite, userId: string): Promise<boolean>
}

export type { InviteKind }
