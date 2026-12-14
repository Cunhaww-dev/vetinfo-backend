import { prisma } from '../../../shared/prisma/client.ts'
import { fileStorage } from '../../../shared/storage/storage.ts'
import { ChangeUserPhoto } from '../application/change-user-photo.usecase.ts'
import { PrismaUserRepository } from './prisma-user.repository.ts'

// O mesmo limite da foto enviada pelo perfil
const MAX_BYTES = 5 * 1024 * 1024
const TIMEOUT_MS = 5000

const changeUserPhoto = new ChangeUserPhoto(
  new PrismaUserRepository(prisma),
  fileStorage,
)

// Só baixa do servidor de fotos do Google. A URL vem do perfil do Google, mas
// a regra evita que o back busque qualquer endereço (SSRF).
function googlePhotoUrl(image: string): URL | null {
  let url: URL
  try {
    url = new URL(image)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (!url.hostname.endsWith('.googleusercontent.com')) return null
  // O Google manda 96px ("=s96-c"). Pede 400px, o tamanho bom para o avatar.
  url.pathname = url.pathname.replace(/=s\d+-c$/, '=s400-c')
  return url
}

// Baixa a foto do Google uma vez e guarda como a foto do perfil. Se der errado,
// a conta segue sem foto: o login nunca falha por causa disso.
export async function importGooglePhoto(userId: string, image: string) {
  const url = googlePhotoUrl(image)
  if (!url) return

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    })
    if (!response.ok) return
    if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) return

    const content = Buffer.from(await response.arrayBuffer())
    if (content.length > MAX_BYTES) return

    // O use case confere o tipo pelos bytes (só imagem) e salva no storage
    await changeUserPhoto.execute({ userId, content })
  } catch (error) {
    console.error('Google photo import failed', error)
  }
}
