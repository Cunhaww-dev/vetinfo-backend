import type { NotificationReadRepository } from '../domain/notification-read-repository.ts'
import type { ListNotifications } from './list-notifications.usecase.ts'

type MarkNotificationsReadInput = {
  userId: string
  // undefined = todas as notificações de agora
  ids?: string[]
}

// Só marca o que é do vet e existe agora: uma chave inventada é ignorada
export class MarkNotificationsRead {
  constructor(
    private readonly list: ListNotifications,
    private readonly reads: NotificationReadRepository,
  ) {}

  async execute(input: MarkNotificationsReadInput): Promise<void> {
    const current = await this.list.execute({ userId: input.userId })
    const unread = current.filter((item) => !item.read).map((item) => item.id)
    const keys = input.ids
      ? unread.filter((id) => input.ids?.includes(id))
      : unread

    if (keys.length > 0) await this.reads.markRead(input.userId, keys)
  }
}
