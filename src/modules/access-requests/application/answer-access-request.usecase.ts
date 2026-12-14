import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { normalizeEmail } from '../domain/access-request.ts'
import type { AccessRequestRepository } from '../domain/access-request-repository.ts'
import { AccessRequestNotFound } from '../domain/errors/access-request-not-found.ts'
import { InvalidPetSelection } from '../domain/errors/invalid-pet-selection.ts'

type Guardian = { userId: string; email: string }

// O pedido pendente que foi para o e-mail desta conta
async function pendingFor(
  requests: AccessRequestRepository,
  requestId: string,
  guardian: Guardian,
) {
  const request = await requests.findById(requestId)
  if (
    !request ||
    request.status !== 'pending' ||
    request.guardianEmail !== normalizeEmail(guardian.email)
  )
    return null
  return request
}

// O tutor aprova e escolhe quais pets o vet passa a ver
export class ApproveAccessRequest {
  constructor(private readonly requests: AccessRequestRepository) {}

  async execute(
    input: Guardian & { requestId: string; patientIds: string[] },
  ): Promise<Either<DomainError, { patientIds: string[] }>> {
    const request = await pendingFor(this.requests, input.requestId, input)
    if (!request) return left(new AccessRequestNotFound())

    const wanted = [...new Set(input.patientIds)]
    const owned = await this.requests.ownedPetIds(input.userId, wanted)
    if (wanted.length === 0 || owned.length !== wanted.length)
      return left(new InvalidPetSelection())

    const done = await this.requests.approve(request, owned, input.userId)
    if (!done) return left(new AccessRequestNotFound())
    return right({ patientIds: owned })
  }
}

// O tutor recusa o pedido. O vet vê que foi recusado.
export class DeclineAccessRequest {
  constructor(private readonly requests: AccessRequestRepository) {}

  async execute(
    input: Guardian & { requestId: string },
  ): Promise<Either<DomainError, null>> {
    const request = await pendingFor(this.requests, input.requestId, input)
    if (!request) return left(new AccessRequestNotFound())

    const done = await this.requests.decide(request.id, 'declined')
    if (!done) return left(new AccessRequestNotFound())
    return right(null)
  }
}
