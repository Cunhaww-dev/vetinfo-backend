import { vaccineDueKey, type Notification } from '../domain/notification.ts'
import type { NotificationReadRepository } from '../domain/notification-read-repository.ts'
import type { DueVaccineSource } from '../domain/due-vaccine-source.ts'

const DAY_MS = 24 * 60 * 60 * 1000
// Avisa a dose atrasada e a que vence nos próximos 7 dias
export const SOON_DAYS = 7

export class ListNotifications {
  constructor(
    private readonly vaccines: DueVaccineSource,
    private readonly reads: NotificationReadRepository,
  ) {}

  async execute(input: { userId: string }): Promise<Notification[]> {
    const today = new Date(new Date().toISOString().slice(0, 10))
    const until = new Date(today.getTime() + SOON_DAYS * DAY_MS)

    const due = await this.vaccines.listDue(input.userId, until)
    const keys = due.map((item) =>
      vaccineDueKey(item.vaccineId, item.nextDoseAt),
    )
    const read = await this.reads.listRead(input.userId, keys)

    return due.map((item, index) => ({
      id: keys[index] as string,
      kind: 'vaccine-due',
      vaccine: { id: item.vaccineId, name: item.name },
      patient: item.patient,
      dueAt: item.nextDoseAt,
      overdue: item.nextDoseAt.getTime() < today.getTime(),
      read: read.has(keys[index] as string),
    }))
  }
}
