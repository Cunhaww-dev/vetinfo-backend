import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { InviteNotAvailable } from '../domain/errors/invite-not-available.ts'
import { InviteNotFound } from '../domain/errors/invite-not-found.ts'
import { hashInviteCode } from '../domain/invite-code.ts'
import type {
  InvitePreview,
  InviteRepository,
} from '../domain/invite-repository.ts'

// Rota pública: a tela do convite mostra o pet e quem convidou antes do login.
// Quem tem o código já pode aceitar, então mostrar o nome do pet não vaza nada a mais.
export class PreviewInvite {
  constructor(private readonly invites: InviteRepository) {}

  async execute(input: {
    code: string
  }): Promise<Either<DomainError, InvitePreview>> {
    const preview = await this.invites.findByCodeHash(
      hashInviteCode(input.code),
    )
    if (!preview) return left(new InviteNotFound())

    const status = preview.invite.status()
    if (status !== 'open') return left(new InviteNotAvailable(status))

    return right(preview)
  }
}
