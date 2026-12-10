import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from '../../src/shared/prisma/client.ts'
import { signUp, startServer } from './http.ts'

// O tutor vê o resumo dos atendimentos e decide quais vets têm acesso ao pet.

let server: Awaited<ReturnType<typeof startServer>>
let vet: { id: string; cookie: string }
let tutor: { id: string; cookie: string }
let otherTutor: { id: string; cookie: string }
let petId: string
let visitId: string
let accessId: string

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')

  server = await startServer()
  const { request } = server
  vet = await signUp(request, {
    name: 'Dra. Ana',
    email: 'ana@test.com',
    type: 'professional',
    crmv: 'SP12345',
  })
  tutor = await signUp(request, {
    name: 'Tutor',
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
  const breed = await prisma.breed.upsert({
    where: { speciesId_name: { speciesId: species.id, name: 'SRD' } },
    update: {},
    create: { name: 'SRD', speciesId: species.id },
  })
  const type = await prisma.attachmentType.upsert({
    where: { name: 'Laudo' },
    update: {},
    create: { name: 'Laudo' },
  })

  // O pet do tutor, com acesso para a Dra. Ana (como depois do QR code)
  const pet = await prisma.patient.create({
    data: {
      userId: tutor.id,
      ownerId: tutor.id,
      ownedAt: new Date(),
      breedId: breed.id,
      name: 'Thor',
      sex: 'male',
      birthDate: new Date('2020-01-01'),
      accesses: { create: { userId: vet.id, grantedById: tutor.id } },
    },
    include: { accesses: true },
  })
  petId = pet.id
  accessId = pet.accesses[0]!.id

  const visit = await prisma.visit.create({
    data: {
      userId: vet.id,
      patientId: petId,
      authorType: 'professional',
      visitedAt: new Date('2026-11-01T10:00:00Z'),
      weightKg: 30,
      finishedAt: new Date('2026-11-01T11:00:00Z'),
      soap: {
        create: {
          subjective: 'Tutor relata vômito',
          objective: 'Mucosas normais',
          assessment: 'Gastrite',
          plan: 'Dieta leve por 3 dias',
        },
      },
      medications: {
        create: {
          userId: vet.id,
          name: 'Omeprazol',
          dosage: '1 mg/kg',
          frequency: '1x ao dia',
          route: 'oral',
          startDate: new Date('2026-11-01'),
          endDate: new Date('2026-11-10'),
        },
      },
      attachments: {
        create: {
          userId: vet.id,
          typeId: type.id,
          fileName: 'laudo.pdf',
          contentType: 'application/pdf',
          sizeBytes: 10,
          storageKey: `attachments/${vet.id}/laudo`,
        },
      },
    },
  })
  visitId = visit.id
  await prisma.vaccine.create({
    data: {
      userId: vet.id,
      patientId: petId,
      name: 'Antirrábica',
      appliedAt: new Date('2025-05-01'),
    },
  })
})

afterAll(() => server.close())

describe('o resumo do tutor', () => {
  it('mostra o diagnóstico e as orientações, sem o S e o O', async () => {
    const response = await server.request('GET', `/me/pets/${petId}/record`, {
      cookie: tutor.cookie,
    })
    expect(response.status).toBe(200)

    const [visit] = response.body.visits
    expect(visit).toMatchObject({
      id: visitId,
      finished: true,
      author: { name: 'Dra. Ana', crmv: 'SP12345' },
      weightKg: 30,
      diagnosis: 'Gastrite',
      orientations: 'Dieta leve por 3 dias',
      medications: [{ name: 'Omeprazol', endDate: '2026-11-10' }],
      attachments: [{ fileName: 'laudo.pdf', type: 'Laudo' }],
    })
    expect(JSON.stringify(response.body)).not.toContain('vômito')
    expect(JSON.stringify(response.body)).not.toContain('Mucosas')
    expect(response.body.otherVaccines).toEqual([
      expect.objectContaining({ name: 'Antirrábica', appliedAt: '2025-05-01' }),
    ])
  })

  it('outro tutor não vê o resumo nem baixa o anexo', async () => {
    const record = await server.request('GET', `/me/pets/${petId}/record`, {
      cookie: otherTutor.cookie,
    })
    expect(record.status).toBe(404)

    const attachment = await prisma.attachment.findFirstOrThrow()
    const file = await server.request(
      'GET',
      `/me/pets/${petId}/attachments/${attachment.id}/file`,
      { cookie: otherTutor.cookie },
    )
    expect(file.status).toBe(404)
  })
})

describe('os acessos do pet', () => {
  it('o tutor vê o vet com acesso e quem deu', async () => {
    const response = await server.request('GET', `/me/pets/${petId}/accesses`, {
      cookie: tutor.cookie,
    })
    expect(response.status).toBe(200)
    expect(response.body).toEqual([
      expect.objectContaining({
        id: accessId,
        active: true,
        vet: expect.objectContaining({ name: 'Dra. Ana', crmv: 'SP12345' }),
        grantedBy: { id: tutor.id, name: 'Tutor' },
      }),
    ])
  })

  it('o tutor tira o acesso: o vet perde o pet, mas guarda o atendimento dele', async () => {
    const revoked = await server.request(
      'DELETE',
      `/me/pets/${petId}/accesses/${accessId}`,
      { cookie: tutor.cookie },
    )
    expect(revoked.status).toBe(204)

    const pet = await server.request('GET', `/patients/${petId}`, {
      cookie: vet.cookie,
    })
    expect(pet.status).toBe(404)

    const visits = await server.request('GET', '/visits', {
      cookie: vet.cookie,
    })
    expect(visits.status).toBe(200)
    expect(JSON.stringify(visits.body)).toContain(visitId)

    const again = await server.request(
      'DELETE',
      `/me/pets/${petId}/accesses/${accessId}`,
      { cookie: tutor.cookie },
    )
    expect(again.status).toBe(404)

    const list = await server.request('GET', `/me/pets/${petId}/accesses`, {
      cookie: tutor.cookie,
    })
    expect(list.body[0].active).toBe(false)
  })
})
