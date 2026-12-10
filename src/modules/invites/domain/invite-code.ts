import { createHash } from 'node:crypto'
import {
  generateShareCode,
  normalizeShareCode,
} from '../../shares/domain/share-code.ts'

// O mesmo formato do código de compartilhamento: 10 letras e números, sem 0/O e 1/I/L.
// A pessoa pode digitar o código quando não dá para ler o QR.
export const generateInviteCode = generateShareCode
export const normalizeInviteCode = normalizeShareCode

// O banco guarda só o hash. O código aberto só aparece na resposta de quem criou.
export function hashInviteCode(code: string): string {
  return createHash('sha256').update(normalizeInviteCode(code)).digest('hex')
}
