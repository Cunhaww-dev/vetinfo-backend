import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ConsoleEmailSender } from '../../src/shared/email/console-email-sender.ts'
import { emailSender } from '../../src/shared/email/email.ts'
import { prisma } from '../../src/shared/prisma/client.ts'
import { signUp, startServer } from './http.ts'

// O vet convida o tutor. O convite vai para o e-mail do tutor cadastrado.
// O tutor entra com esse e-mail, confirma que o pet é dele e vira o dono.

let server: Awaited<ReturnType<typeof startServer>>
let vet: { id: string; cookie: string }
let otherVet: { id: string; cookie: string }
let tutor: { id: string; cookie: string }
let otherTutor: { id: string; cookie: string }
const patientId = randomUUID()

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
    name: 'Tutor',
    email: 'tutor@test.com',
    type: 'guardian',
  })
  otherTutor = await signUp(server.request, {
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
  await prisma.patient.create({
    data: {
      id: patientId,
      userId: vet.id,
      breedId: breed.id,
      name: 'Thor',
      sex: 'male',
      birthDate: new Date('2020-01-01'),
      accesses: { create: { userId: vet.id, grantedById: vet.id } },
    },
  })
})

afterAll(() => server.close())

describe('conta de tutor', () => {
  it('o cadastro com senha cria a conta de tutor, sem CRMV', async () => {
    const response = await server.request('POST', '/users', {
      body: {
        name: 'Tutora Nova',
        email: 'nova@test.com',
        password: 'password123',
        type: 'guardian',
        crmv: 'SP12345',
      },
    })
    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({ type: 'guardian', crmv: null })
  })

  it('o tutor não entra nas rotas da clínica', async () => {
    const { request } = server
    for (const path of ['/patients', '/guardians', '/visits'])
      expect(
        (await request('GET', path, { cookie: tutor.cookie })).status,
      ).toBe(403)

    const me = await request('GET', '/users/me', { cookie: tutor.cookie })
    expect(me.body.type).toBe('guardian')
  })

  it('o tutor não ativa CRMV', async () => {
    const response = await server.request('PATCH', '/users/me/crmv', {
      cookie: tutor.cookie,
      body: { crmv: 'SP99999' },
    })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('WRONG_ACCOUNT_TYPE')
  })
})

describe('convite do tutor', () => {
  let code: string
  const sent = () => (emailSender() as ConsoleEmailSender).sent

  it('sem tutor com e-mail no pet, não tem convite', async () => {
    const response = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: vet.cookie },
    )
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('GUARDIAN_EMAIL_REQUIRED')

    // O vet cadastra o tutor do pet. O e-mail com maiúsculas é o mesmo.
    await prisma.patient.update({
      where: { id: patientId },
      data: {
        guardian: {
          create: {
            userId: vet.id,
            name: 'Marina Costa',
            phone: '11987654321',
            email: 'TUTOR@test.com',
            birthDate: new Date('1990-01-01'),
          },
        },
      },
    })
  })

  it('o vet sem acesso ao pet não convida', async () => {
    const response = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: otherVet.cookie },
    )
    expect(response.status).toBe(404)
  })

  it('o convite novo revoga o anterior', async () => {
    const first = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: vet.cookie },
    )
    const second = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: vet.cookie },
    )
    expect(second.status).toBe(201)
    expect(second.body.kind).toBe('owner')
    expect(second.body.sentTo).toBe('TUTOR@test.com')
    code = second.body.code

    // O convite vai por e-mail para o tutor, com o link do convite
    const email = sent().findLast((item) => item.to === 'TUTOR@test.com')
    expect(email?.subject).toContain('Thor')
    expect(email?.text).toContain(`/convite/${code}`)

    const old = await server.request('GET', `/invites/${first.body.code}`)
    expect(old.status).toBe(410)
  })

  it('sem login, a tela do convite mostra o pet e quem convidou', async () => {
    // O código digitado em minúsculas e com espaço também vale
    const typed = code.toLowerCase().replace(/(.{5})/, '$1 ')
    const response = await server.request(
      'GET',
      `/invites/${encodeURIComponent(typed)}`,
    )
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      kind: 'owner',
      patient: { name: 'Thor', species: 'Cão', breed: 'SRD' },
      createdBy: { name: 'Vet A', crmv: 'SP12345' },
      sentTo: 'TU***@test.com',
    })
  })

  it('o banco guarda só o hash do código', async () => {
    const invites = await prisma.patientInvite.findMany()
    for (const invite of invites) expect(invite.codeHash).not.toContain(code)
  })

  it('o vet não aceita o convite de tutor', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: otherVet.cookie,
    })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('WRONG_ACCOUNT_TYPE')
  })

  it('outro tutor não aceita o convite de outro e-mail', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: otherTutor.cookie,
      body: { confirm: true },
    })
    expect(response.status).toBe(403)
    expect(response.body.code).toBe('INVITE_EMAIL_MISMATCH')
  })

  it('sem confirmar que o pet é dele, o tutor não aceita', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: tutor.cookie,
    })
    expect(response.status).toBe(422)
    expect(response.body.code).toBe('INVITE_CONFIRMATION_REQUIRED')
  })

  it('o tutor aceita e vira o dono do pet', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: tutor.cookie,
      body: { confirm: true },
    })
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ kind: 'owner', patientId })

    const patient = await prisma.patient.findUniqueOrThrow({
      where: { id: patientId },
    })
    expect(patient.ownerId).toBe(tutor.id)

    const shown = await server.request('GET', `/patients/${patientId}`, {
      cookie: vet.cookie,
    })
    expect(shown.body.hasOwnerAccount).toBe(true)
  })

  it('o convite serve uma vez', async () => {
    const response = await server.request('POST', `/invites/${code}/accept`, {
      cookie: otherTutor.cookie,
    })
    expect(response.status).toBe(410)
    expect(response.body.code).toBe('INVITE_NOT_AVAILABLE')
  })

  it('o pet com dono não recebe convite novo e não é apagado pelo vet', async () => {
    const invite = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: vet.cookie },
    )
    expect(invite.status).toBe(409)
    expect(invite.body.code).toBe('PATIENT_ALREADY_OWNED')

    const removed = await server.request('DELETE', `/patients/${patientId}`, {
      cookie: vet.cookie,
    })
    expect(removed.status).toBe(404)
  })

  it('o convite vencido não vale', async () => {
    await prisma.patient.update({
      where: { id: patientId },
      data: { ownerId: null, ownedAt: null },
    })
    const created = await server.request(
      'POST',
      `/patients/${patientId}/invites`,
      { cookie: vet.cookie },
    )
    await prisma.patientInvite.update({
      where: { id: created.body.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })

    const response = await server.request(
      'POST',
      `/invites/${created.body.code}/accept`,
      { cookie: tutor.cookie, body: { confirm: true } },
    )
    expect(response.status).toBe(410)
  })

  it('código que não existe', async () => {
    const response = await server.request('GET', '/invites/AAAAAAAAAA')
    expect(response.status).toBe(404)
    expect(response.body.code).toBe('INVITE_NOT_FOUND')
  })
})
