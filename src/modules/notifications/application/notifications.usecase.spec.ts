import { describe, expect, it } from 'vitest'
import type { DueVaccineSource } from '../domain/due-vaccine-source.ts'
import type { NotificationReadRepository } from '../domain/notification-read-repository.ts'
import { ListNotifications } from './list-notifications.usecase.ts'
import { MarkNotificationsRead } from './mark-notifications-read.usecase.ts'

const DAY_MS = 24 * 60 * 60 * 1000
const today = new Date(new Date().toISOString().slice(0, 10))

const due = [
  {
    vaccineId: 'v1',
    name: 'V10',
    nextDoseAt: new Date(today.getTime() - 3 * DAY_MS),
    patient: { id: 'p1', name: 'Thor' },
  },
  {
    vaccineId: 'v2',
    name: 'Antirrábica',
    nextDoseAt: new Date(today.getTime() + 2 * DAY_MS),
    patient: { id: 'p2', name: 'Mel' },
  },
]

function setup() {
  const read = new Set<string>()
  const vaccines: DueVaccineSource = { listDue: async () => due }
  const reads: NotificationReadRepository = {
    listRead: async (_userId, keys) =>
      new Set(keys.filter((key) => read.has(key))),
    markRead: async (_userId, keys) => {
      keys.forEach((key) => read.add(key))
    },
  }
  const list = new ListNotifications(vaccines, reads)
  return { list, mark: new MarkNotificationsRead(list, reads), read }
}

describe('ListNotifications', () => {
  it('cria uma notificação por dose, com a atrasada marcada', async () => {
    const { list } = setup()

    const items = await list.execute({ userId: 'u1' })

    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      kind: 'vaccine-due',
      overdue: true,
      read: false,
      patient: { name: 'Thor' },
    })
    expect(items[0]?.id).toMatch(/^vaccine-due:v1:\d{4}-\d{2}-\d{2}$/)
    expect(items[1]?.overdue).toBe(false)
  })
})

describe('MarkNotificationsRead', () => {
  it('marca só os ids pedidos e ignora id inventado', async () => {
    const { list, mark, read } = setup()
    const [first] = await list.execute({ userId: 'u1' })

    await mark.execute({ userId: 'u1', ids: [first!.id, 'vaccine-due:x:1'] })

    expect([...read]).toEqual([first!.id])
    const items = await list.execute({ userId: 'u1' })
    expect(items.map((item) => item.read)).toEqual([true, false])
  })

  it('sem ids, marca todas', async () => {
    const { list, mark } = setup()

    await mark.execute({ userId: 'u1' })

    const items = await list.execute({ userId: 'u1' })
    expect(items.every((item) => item.read)).toBe(true)
  })
})
