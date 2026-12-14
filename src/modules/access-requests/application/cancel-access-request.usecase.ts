import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { AccessRequestRepository } from '../domain/access-request-repository.ts'
import { AccessRequestNotFound } from '../domain/errors/access-request-not-found.ts'

// O vet desiste do pedido que ainda não teve resposta
export class CancelAccessRequest {
  constructor(private readonly requests: AccessRequestRepository) {}

  async execute(input: {
    vetId: string
    requestId: string
  }): Promise<Either<DomainError, null>> {
    const request = await this.requests.findById(input.requestId)
    if (
      !request ||
      request.vetId !== input.vetId ||
      request.status !== 'pending'
    )
      return left(new AccessRequestNotFound())

    const done = await this.requests.decide(request.id, 'cancelled')
    if (!done) return left(new AccessRequestNotFound())
    return right(null)
  }
}
