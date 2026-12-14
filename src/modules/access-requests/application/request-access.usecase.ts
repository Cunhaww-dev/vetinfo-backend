import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import {
  type AccessRequest,
  MAX_PENDING_PER_VET,
  normalizeEmail,
} from '../domain/access-request.ts'
import type { AccessRequestRepository } from '../domain/access-request-repository.ts'
import { TooManyPendingRequests } from '../domain/errors/too-many-pending-requests.ts'

export type AccessRequestMail = { to: string; vetName: string }

// O vet pede para ver os pets do tutor. O pedido repetido devolve o mesmo,
// sem mandar outro e-mail. A resposta é igual com ou sem conta no e-mail.
export class RequestAccess {
  constructor(
    private readonly requests: AccessRequestRepository,
    private readonly sendMail: (mail: AccessRequestMail) => void,
  ) {}

  async execute(input: {
    vetId: string
    email: string
    message?: string | null
  }): Promise<Either<DomainError, AccessRequest>> {
    const guardianEmail = normalizeEmail(input.email)

    const pending = await this.requests.findPending(input.vetId, guardianEmail)
    if (pending) return right(pending)

    const count = await this.requests.countPending(input.vetId)
    if (count >= MAX_PENDING_PER_VET) return left(new TooManyPendingRequests())

    const request = await this.requests.create({
      vetId: input.vetId,
      guardianEmail,
      message: input.message?.trim() || null,
    })
    const vetName = await this.requests.findVetName(input.vetId)
    this.sendMail({ to: guardianEmail, vetName })

    return right(request)
  }
}
