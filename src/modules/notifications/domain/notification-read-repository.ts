// Guarda só quais notificações o vet já leu (pela chave)
export interface NotificationReadRepository {
  // Das chaves pedidas, quais já foram lidas
  listRead(userId: string, keys: string[]): Promise<Set<string>>
  markRead(userId: string, keys: string[]): Promise<void>
}
