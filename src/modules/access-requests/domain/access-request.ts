export type AccessRequestStatus =
  'pending' | 'approved' | 'declined' | 'cancelled'

// O vet que pediu, do jeito que o tutor vê
export type RequestVet = {
  name: string
  crmv: string | null
  clinic: string | null
  city: string | null
  state: string | null
}

export type AccessRequest = {
  id: string
  vetId: string
  guardianEmail: string
  message: string | null
  status: AccessRequestStatus
  createdAt: Date
  decidedAt: Date | null
}

export type ReceivedRequest = AccessRequest & { vet: RequestVet }

// O e-mail fica sempre em minúsculas e sem espaço: é a chave do pedido
export const normalizeEmail = (email: string) => email.trim().toLowerCase()

// Um vet não acumula pedidos sem resposta. Barra o envio de e-mail em massa.
export const MAX_PENDING_PER_VET = 20
