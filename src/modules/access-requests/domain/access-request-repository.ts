import type { AccessRequest, ReceivedRequest } from './access-request.ts'

export interface AccessRequestRepository {
  create(input: {
    vetId: string
    guardianEmail: string
    message: string | null
  }): Promise<AccessRequest>
  findPending(
    vetId: string,
    guardianEmail: string,
  ): Promise<AccessRequest | null>
  countPending(vetId: string): Promise<number>
  listByVet(vetId: string): Promise<ReceivedRequest[]>
  listPendingForEmail(guardianEmail: string): Promise<ReceivedRequest[]>
  findById(id: string): Promise<AccessRequest | null>
  findVetName(vetId: string): Promise<string>
  // Os ids que são pets vivos do tutor. O que sobrar não é dele.
  ownedPetIds(userId: string, patientIds: string[]): Promise<string[]>
  // Fecha o pedido pendente. false = outro pedido decidiu antes.
  decide(id: string, status: 'declined' | 'cancelled'): Promise<boolean>
  // Fecha o pedido e dá o acesso aos pets, juntos. Pula o pet que o vet já vê.
  approve(
    request: AccessRequest,
    patientIds: string[],
    grantedById: string,
  ): Promise<boolean>
}
