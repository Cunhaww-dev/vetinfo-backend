import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../../src/shared/prisma/client.ts'
import { signUp, startServer } from './http.ts'

// O tutor cadastra o pet e mostra o QR code na clínica. O vet que lê ganha acesso.

let server: Awaited<ReturnType<typeof startServer>>
let vet: { id: string; cookie: string }
let otherVet: { id: string; cookie: string }
let student: { id: string; cookie: string }
let tutor: { id: string; cookie: string }
let otherTutor: { id: string; cookie: string }
let breedId: string
let petId: string
let code: string

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')

  server = await startServer()
  const { request } = server
  vet = await signUp(request, {
    name: 'Vet A',
    email: 'vet-a@test.com',
    type: 'professional',
    crmv: 'SP12345',
  })
  otherVet = await signUp(request, {
    name: 'Vet B',
    email: 'vet-b@test.com',
    type: 'professional',
    crmv: 'RJ54321',
  })
  student = await signUp(request, {
    name: 'Estudante',
    email: 'student@test.com',
    type: 'student',
  })
  tutor = await signUp(request, {
    name: 'Tutora Ana',
    email: 'tutor@test.com',
    type: 'guardian',
  })
  otherTutor = await signUp(request, {
    name: 'Outro tutor',
    email: 'outro@test.com',
    type: 'guardian',
  })

  const species = await prisma.species.upsert({
    where: { name: 'Cão' },
    update: {},
    create: { name: 'Cão' },
  })
  breedId = (
    await prisma.breed.upsert({
      where: { speciesId_name: { speciesId: species.id, name: 'SRD' } },
      update: {},
      create: { name: 'SRD', speciesId: species.id },
    })
  ).id
})

afterAll(() => server.close())

describe('o tutor cadastra o pet', () => {
  it('o pet nasce do tutor, e nenhum vet vê', async () => {
    const created = await server.request('POST', '/me/pets', {
      cookie: tutor.cookie,
      body: {
        breedId,
        name: 'Luna',
        sex: 'female',
        birthDate: '2022-03-10',
        microchip: '123', // o tutor não manda microchip: o campo é ignorado
      },
    })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ name: 'Luna', microchip: null })
    petId = created.body.id

    const mine = await server.request('GET', '/me/pets', {
      cookie: tutor.cookie,
    })
    expect(mine.body.map((pet: { id: string }) => pet.id)).toEqual([petId])

    const byVet = await server.request('GET', `/patients/${petId}`, {
      cookie: vet.cookie,
    })
    expect(byVet.status).toBe(404)
    expect(
      await prisma.patientAccess.count({ where: { patientId: petId } }),
    ).toBe(0)
  })

  it('outro tutor não vê o pet, e o vet não usa as rotas do tutor', async () => {
    const other = await server.request('GET', `/me/pets/${petId}`, {
      cookie: otherTutor.cookie,
    })
    expect(other.status).toBe(404)

    const byVet = await server.request('GET', '/me/pets', {
      cookie: vet.cookie,
    })
    expect(byVet.status).toBe(403)
  })

  it('o tutor só muda o nome, e a mudança entra no histórico', async () => {
    const renamed = await server.request('PATCH', `/me/pets/${petId}`, {
      cookie: tutor.cookie,
      body: { name: 'Luninha' },
    })
    expect(renamed.status).toBe(200)
    expect(renamed.body.name).toBe('Luninha')

    const other = await server.request('PATCH', `/me/pets/${petId}`, {
      cookie: tutor.cookie,
      body: { name: 'Luna', breedId },
    })
    expect(other.status).toBe(400)

    const [change] = await prisma.patientChange.findMany({
      where: { patientId: petId },
    })
    expect(change?.userId).toBe(tutor.id)
  })
})

describe('QR code na clínica', () => {
  it('outro tutor não gera QR do pet', async () => {
    const response = await server.request('POST', `/me/pets/${petId}/invites`, {
      cookie: otherTutor.cookie,
    })
    expect(response.status).toBe(404)
  })

  it('o tutor gera o QR, que vale 30 minutos', async () => {
    const response = await server.request('POST', `/me/pets/${petId}/invites`, {
      cookie: tutor.cookie,
    })
    expect(response.status).toBe(201)
    expect(response.body.kind).toBe('vet')
    code = response.body.code

    const minutes =
      (new Date(response.body.expiresAt).getTime() - Date.now()) / 60000
    expect(minutes).toBeGreaterThan(29)
    expect(minutes).toBeLessThanOrEqual(30)
  })

  it('o estudante e o tutor não aceitam o QR do vet', async () => {
    for (const user of [student, otherTutor]) {
      const response = await server.request('POST', `/invites/${code}/accept`, {
        cookie: user.cookie,
      })
      expect(response.status).toBe(403)
    }
  })

  it('o vet lê o QR e ganha acesso, dado pelo tutor', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: vet.cookie,
    })
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ kind: 'vet', patientId: petId })

    const shown = await server.request('GET', `/patients/${petId}`, {
      cookie: vet.cookie,
    })
    expect(shown.status).toBe(200)
    expect(shown.body.hasOwnerAccount).toBe(true)

    const access = await prisma.patientAccess.findFirstOrThrow({
      where: { patientId: petId, userId: vet.id },
    })
    expect(access.grantedById).toBe(tutor.id)

    // O vet completa a ficha
    const updated = await server.request('PATCH', `/patients/${petId}`, {
      cookie: vet.cookie,
      body: { microchip: '985000000000001' },
    })
    expect(updated.status).toBe(200)
  })

  it('o QR serve uma vez', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: otherVet.cookie,
    })
    expect(response.status).toBe(410)
  })
})
