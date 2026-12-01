import { describe, expect, it } from 'vitest'
import { User } from '../domain/user-entity.ts'
import type { UserRepository } from '../domain/user-repository.ts'
import { UpdateUserProfile } from './update-user-profile.usecase.ts'

const ana = User.restore({
  id: 'user-1',
  name: 'Ana',
  email: 'ana@test.com',
  type: 'professional',
  crmv: 'SP12345',
  createdAt: new Date('2026-01-01'),
  crmvActivatedAt: new Date('2026-01-01'),
})

function setup(user: User | null) {
  const saved: User[] = []
  const users: UserRepository = {
    findByEmail: async () => null,
    findById: async () => user,
    update: async (changed) => {
      saved.push(changed)
    },
  }
  return { useCase: new UpdateUserProfile(users), saved }
}

describe('UpdateUserProfile', () => {
  it('salva o perfil novo', async () => {
    const { useCase, saved } = setup(ana)

    const result = await useCase.execute({
      userId: 'user-1',
      clinic: 'Clínica Patas',
    })

    expect(result.isRight()).toBe(true)
    expect(saved[0]?.profile.clinic).toBe('Clínica Patas')
  })

  it('não salva quando o perfil é inválido', async () => {
    const { useCase, saved } = setup(ana)

    const result = await useCase.execute({ userId: 'user-1', state: 'XX' })

    expect(result.value).toMatchObject({ code: 'INVALID_PROFILE' })
    expect(saved).toHaveLength(0)
  })

  it('responde USER_NOT_FOUND sem usuário', async () => {
    const { useCase } = setup(null)

    const result = await useCase.execute({ userId: 'user-2', name: 'Bia' })

    expect(result.value).toMatchObject({ code: 'USER_NOT_FOUND' })
  })
})
