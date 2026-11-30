// A notificação não é uma tabela: ela nasce dos dados do vet. Hoje só existe
// o aviso de dose de vacina perto (ou atrasada). O id é estável: a mesma dose
// gera sempre a mesma chave. Se a data da dose mudar, vira uma notificação nova.
export type Notification = {
  id: string
  kind: 'vaccine-due'
  vaccine: { id: string; name: string }
  patient: { id: string; name: string }
  dueAt: Date
  overdue: boolean
  read: boolean
}

export const vaccineDueKey = (vaccineId: string, dueAt: Date) =>
  `vaccine-due:${vaccineId}:${dueAt.toISOString().slice(0, 10)}`
