import type { PrismaClient } from '../../../generated/prisma/client.ts'
import type { NotificationReadRepository } from '../domain/notification-read-repository.ts'

export class PrismaNotificationReadRepository implements NotificationReadRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listRead(userId: string, keys: string[]): Promise<Set<string>> {
    if (keys.length === 0) return new Set()
    const rows = await this.prisma.notificationRead.findMany({
      where: { userId, key: { in: keys } },
      select: { key: true },
    })
    return new Set(rows.map((row) => row.key))
  }

  async markRead(userId: string, keys: string[]): Promise<void> {
    // skipDuplicates: marcar de novo uma já lida não dá erro
    await this.prisma.notificationRead.createMany({
      data: keys.map((key) => ({ userId, key })),
      skipDuplicates: true,
    })
  }
}
