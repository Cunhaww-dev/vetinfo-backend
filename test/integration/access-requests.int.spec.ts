import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ConsoleEmailSender } from '../../src/shared/email/console-email-sender.ts'
import { emailSender } from '../../src/shared/email/email.ts'
import { prisma } from '../../src/shared/prisma/client.ts'
import { signUp, startServer } from './http.ts'

// O vet pede para ver os pets de um tutor pelo e-mail. O tutor escolhe os pets.

let server: Awaited<ReturnType<typeof startServer>>
let vet: { id: string; cookie: string }
let otherVet: { id: string; cookie: string }
let tutor: { id: string; cookie: string }
let otherTutor: { id: string; cookie: string }
const thor = randomUUID()
const mel = randomUUID()
const notMine = randomUUID()
const sent = () => (emailSender() as ConsoleEmailSender).sent

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')

  server = await startServer()
  vet = await signUp(server.request, {
    name: 'Vet A',
    email: 'vet-a@test.com',
    type: 'professional',
    crmv: 'SP12345',
  })
  otherVet = await signUp(server.request, {
    name: 'Vet B',
    email: 'vet-b@test.com',
    type: 'professional',
    crmv: 'RJ54321',
  })
  tutor = await signUp(server.request, {
    name: 'Tutora',
    email: 'tutora@test.com',
    type: 'guardian',
  })
  otherTutor = await signUp(server.request, {
    name: 'Outro',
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
  const pet = (id: string, name: string, owner: string) =>
    prisma.patient.create({
      data: {
        id,
        userId: owner,
        ownerId: owner,
        breedId: breed.id,
        name,
        sex: 'male',
        birthDate: new Date('2020-01-01'),
      },
    })
  await pet(thor, 'Thor', tutor.id)
  await pet(mel, 'Mel', tutor.id)
  await pet(notMine, 'Bidu', otherTutor.id)
})

afterAll(() => server.close())

describe('pedido de acesso', () => {
  let requestId: string

  it('o tutor não pede acesso', async () => {
    const response = await server.request('POST', '/access-requests', {
      cookie: tutor.cookie,
      body: { email: 'outro@test.com' },
    })
    expect(response.status).toBe(403)
  })

  it('o vet pede pelo e-mail, e o tutor recebe um e-mail', async () => {
    const response = await server.request('POST', '/access-requests', {
      cookie: vet.cookie,
      body: { email: ' Tutora@Test.com ', message: 'Atendi o Thor ontem' },
    })
    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({
      guardianEmail: 'tutora@test.com',
      status: 'pending',
      message: 'Atendi o Thor ontem',
    })
    requestId = response.body.id

    const email = sent().findLast((item) => item.to === 'tutora@test.com')
    expect(email?.subject).toContain('Vet A')
    expect(email?.text).toContain('/tutor/pedidos')
  })

  it('o pedido repetido devolve o mesmo, sem outro e-mail', async () => {
    const before = sent().length
    const response = await server.request('POST', '/access-requests', {
      cookie: vet.cookie,
      body: { email: 'tutora@test.com' },
    })
    expect(response.body.id).toBe(requestId)
    expect(sent()).toHaveLength(before)
  })

  it('o e-mail sem conta recebe o pedido do mesmo jeito', async () => {
    const response = await server.request('POST', '/access-requests', {
      cookie: vet.cookie,
      body: { email: 'sem-conta@test.com' },
    })
    expect(response.status).toBe(201)
  })

  it('o tutor vê só os pedidos do e-mail dele', async () => {
    const mine = await server.request('GET', '/me/access-requests', {
      cookie: tutor.cookie,
    })
    expect(mine.body).toHaveLength(1)
    expect(mine.body[0].vet).toMatchObject({ name: 'Vet A', crmv: 'SP12345' })

    const other = await server.request('GET', '/me/access-requests', {
      cookie: otherTutor.cookie,
    })
    expect(other.body).toHaveLength(0)
  })

  it('outro tutor não responde o pedido', async () => {
    const response = await server.request(
      'POST',
      `/me/access-requests/${requestId}/approve`,
      { cookie: otherTutor.cookie, body: { patientIds: [notMine] } },
    )
    expect(response.status).toBe(404)
  })

  it('o tutor não libera pet de outro tutor', async () => {
    const response = await server.request(
      'POST',
      `/me/access-requests/${requestId}/approve`,
      { cookie: tutor.cookie, body: { patientIds: [thor, notMine] } },
    )
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('INVALID_PET_SELECTION')
  })

  it('o tutor aprova só o Thor, e o vet passa a ver só o Thor', async () => {
    const response = await server.request(
      'POST',
      `/me/access-requests/${requestId}/approve`,
      { cookie: tutor.cookie, body: { patientIds: [thor] } },
    )
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ patientIds: [thor] })

    const seen = await server.request('GET', `/patients/${thor}`, {
      cookie: vet.cookie,
    })
    expect(seen.status).toBe(200)
    const hidden = await server.request('GET', `/patients/${mel}`, {
      cookie: vet.cookie,
    })
    expect(hidden.status).toBe(404)

    const access = await prisma.patientAccess.findFirstOrThrow({
      where: { patientId: thor, userId: vet.id },
    })
    expect(access.grantedById).toBe(tutor.id)
  })

  it('o pedido respondido não serve de novo', async () => {
    const response = await server.request(
      'POST',
      `/me/access-requests/${requestId}/decline`,
      { cookie: tutor.cookie },
    )
    expect(response.status).toBe(404)
  })

  it('o vet vê a resposta e cancela o que ficou sem resposta', async () => {
    const list = await server.request('GET', '/access-requests', {
      cookie: vet.cookie,
    })
    const statuses = list.body.map(
      (r: { guardianEmail: string; status: string }) =>
        `${r.guardianEmail}:${r.status}`,
    )
    expect(statuses).toEqual(
      expect.arrayContaining([
        'tutora@test.com:approved',
        'sem-conta@test.com:pending',
      ]),
    )

    const pending = list.body.find(
      (r: { status: string }) => r.status === 'pending',
    )
    const notHis = await server.request(
      'DELETE',
      `/access-requests/${pending.id}`,
      { cookie: otherVet.cookie },
    )
    expect(notHis.status).toBe(404)
    const cancelled = await server.request(
      'DELETE',
      `/access-requests/${pending.id}`,
      { cookie: vet.cookie },
    )
    expect(cancelled.status).toBe(204)
  })

  it('o tutor recusa, e o vet vê recusado', async () => {
    const created = await server.request('POST', '/access-requests', {
      cookie: otherVet.cookie,
      body: { email: 'tutora@test.com' },
    })
    const declined = await server.request(
      'POST',
      `/me/access-requests/${created.body.id}/decline`,
      { cookie: tutor.cookie },
    )
    expect(declined.status).toBe(204)

    const list = await server.request('GET', '/access-requests', {
      cookie: otherVet.cookie,
    })
    expect(list.body[0].status).toBe('declined')
  })
})
