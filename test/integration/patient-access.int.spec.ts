import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { DeleteAttachment } from '../../src/modules/attachments/application/delete-attachment.usecase.ts'
import { PrismaAttachmentRepository } from '../../src/modules/attachments/infra/prisma-attachment.repository.ts'
import { PrismaConsentRepository } from '../../src/modules/consents/infra/prisma-consent.repository.ts'
import { UpdateGuardian } from '../../src/modules/guardians/application/update-guardian.usecase.ts'
import { PrismaGuardianRepository } from '../../src/modules/guardians/infra/prisma-guardian.repository.ts'
import { StopMedication } from '../../src/modules/medications/application/stop-medication.usecase.ts'
import { PrismaMedicationRepository } from '../../src/modules/medications/infra/prisma-medication.repository.ts'
import { UpdatePatient } from '../../src/modules/patients/application/update-patient.usecase.ts'
import { PrismaPatientRepository } from '../../src/modules/patients/infra/prisma-patient.repository.ts'
import { PrismaUserRepository } from '../../src/modules/users/infra/prisma-user.repository.ts'
import { UpdateVaccine } from '../../src/modules/vaccines/application/update-vaccine.usecase.ts'
import { PrismaVaccineRepository } from '../../src/modules/vaccines/infra/prisma-vaccine.repository.ts'
import { FinishVisit } from '../../src/modules/visits/application/finish-visit.usecase.ts'
import { RegisterVisit } from '../../src/modules/visits/application/register-visit.usecase.ts'
import { UpdateVisit } from '../../src/modules/visits/application/update-visit.usecase.ts'
import { PrismaVisitRepository } from '../../src/modules/visits/infra/prisma-visit.repository.ts'
import { prisma } from '../../src/shared/prisma/client.ts'

// O vet A cadastra o pet e escreve tudo. O vet B ganha acesso ao pet:
// ele vê tudo o que o A escreveu, mas só muda o pet e o que ele mesmo escreve.

const A = randomUUID()
const B = randomUUID()
const ids = {
  guardian: randomUUID(),
  patient: randomUUID(),
  visit: randomUUID(),
  medication: randomUUID(),
  vaccine: randomUUID(),
  attachment: randomUUID(),
}

const patients = new PrismaPatientRepository(prisma)
const visits = new PrismaVisitRepository(prisma)
const medications = new PrismaMedicationRepository(prisma)
const vaccines = new PrismaVaccineRepository(prisma)
const attachments = new PrismaAttachmentRepository(prisma)
const guardians = new PrismaGuardianRepository(prisma)

const grantToB = () =>
  prisma.patientAccess.create({
    data: { patientId: ids.patient, userId: B, grantedById: A },
  })

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('_test'))
    throw new Error('Integration tests must run on the _test database')

  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE')

  await prisma.user.createMany({
    data: [A, B].map((id) => ({
      id,
      name: id === A ? 'Vet A' : 'Vet B',
      email: `${id}@test.com`,
      type: 'professional' as const,
    })),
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

  await prisma.guardian.create({
    data: {
      id: ids.guardian,
      userId: A,
      name: 'Tutor A',
      phone: '21999990000',
      email: 'tutor@a.com',
      birthDate: new Date('1990-01-01'),
    },
  })
  await prisma.patient.create({
    data: {
      id: ids.patient,
      userId: A,
      guardianId: ids.guardian,
      breedId: breed.id,
      name: 'Thor',
      sex: 'male',
      birthDate: new Date('2020-01-01'),
      accesses: { create: { userId: A, grantedById: A } },
    },
  })
  await prisma.visit.create({
    data: {
      id: ids.visit,
      userId: A,
      patientId: ids.patient,
      authorType: 'professional',
      visitedAt: new Date('2026-11-01T10:00:00Z'),
      weightKg: 30,
      soap: { create: { plan: 'Retorno' } },
    },
  })
  await prisma.medication.create({
    data: {
      id: ids.medication,
      userId: A,
      visitId: ids.visit,
      name: 'Meloxicam',
      dosage: '0,1 mg/kg',
      frequency: '1x ao dia',
      route: 'oral',
      startDate: new Date('2026-11-01'),
      continuousUse: true,
    },
  })
  await prisma.vaccine.create({
    data: {
      id: ids.vaccine,
      userId: A,
      patientId: ids.patient,
      visitId: ids.visit,
      name: 'V10',
      appliedAt: new Date('2026-11-01'),
    },
  })
  await prisma.attachment.create({
    data: {
      id: ids.attachment,
      userId: A,
      visitId: ids.visit,
      typeId: type.id,
      fileName: 'laudo.pdf',
      contentType: 'application/pdf',
      sizeBytes: 10,
      storageKey: `attachments/${A}/${ids.attachment}`,
    },
  })
})

describe('acesso ao pet', () => {
  it('sem acesso, o B não vê nada do pet', async () => {
    expect(await patients.findById(ids.patient, B)).toBeNull()
    expect(await visits.listByPatient(ids.patient, B)).toEqual([])
    expect(await guardians.findById(ids.guardian, B)).toBeNull()
  })

  it('com acesso, o B vê o pet, o tutor e o que o A escreveu', async () => {
    await grantToB()

    expect(await patients.findById(ids.patient, B)).not.toBeNull()
    expect((await patients.listByUser(B, {})).map((p) => p.id)).toEqual([
      ids.patient,
    ])
    expect(await guardians.findById(ids.guardian, B)).not.toBeNull()

    const visit = await visits.findById(ids.visit, B)
    expect(visit?.userId).toBe(A) // o autor continua sendo o A
    expect(visit?.author).toEqual({ name: 'Vet A', crmv: null })
    expect(await medications.listByPatient(ids.patient, B)).toHaveLength(1)
    expect(await vaccines.listByPatient(ids.patient, B)).toHaveLength(1)
    expect(await attachments.listByPatient(ids.patient, B)).toHaveLength(1)
    // A ficha do pet lista os consentimentos: sem o pet aqui, ela não abre
    expect(
      await new PrismaConsentRepository(prisma).findPatient(ids.patient, B),
    ).not.toBeNull()
  })

  it('o B não muda o que o A escreveu, nem o tutor do A', async () => {
    const results = [
      await new UpdateVisit(visits).execute({
        userId: B,
        visitId: ids.visit,
        soap: { plan: 'Outro plano' },
      }),
      await new FinishVisit(visits).execute({ userId: B, visitId: ids.visit }),
      await new StopMedication(medications).execute({
        userId: B,
        medicationId: ids.medication,
      }),
      await new UpdateVaccine(vaccines).execute({
        userId: B,
        vaccineId: ids.vaccine,
        manufacturer: 'Outro',
      }),
      await new DeleteAttachment(attachments).execute({
        userId: B,
        attachmentId: ids.attachment,
      }),
      await new UpdateGuardian(guardians).execute({
        userId: B,
        guardianId: ids.guardian,
        name: 'Outro nome',
      }),
    ]

    for (const result of results)
      expect(result.value).toMatchObject({ code: 'NOT_THE_AUTHOR' })

    const soap = await prisma.visitSoap.findUnique({
      where: { visitId: ids.visit },
    })
    expect(soap?.plan).toBe('Retorno')
  })

  it('o B edita o pet e cria o próprio atendimento', async () => {
    const updated = await new UpdatePatient(patients).execute({
      userId: B,
      patientId: ids.patient,
      coatColor: 'Caramelo',
    })
    expect(updated.isRight()).toBe(true)

    // A mudança fica no histórico, com o nome do B
    const [change] = await patients.listChanges(ids.patient)
    expect(change?.user.name).toBe('Vet B')
    expect(change?.changes).toEqual([
      { field: 'coatColor', from: null, to: 'Caramelo' },
    ])

    const created = await new RegisterVisit(
      visits,
      new PrismaUserRepository(prisma),
    ).execute({
      userId: B,
      patientId: ids.patient,
      visitedAt: new Date('2026-12-01T10:00:00Z'),
    })
    expect(created.isRight()).toBe(true)

    // O A também vê o atendimento do B, e a lista de cada um só tem os dele
    expect(await visits.listByPatient(ids.patient, A)).toHaveLength(2)
    const ofA = await visits.search(A, { page: 1, pageSize: 20 })
    expect(ofA.items.map((item) => item.id)).toEqual([ids.visit])
  })

  it('sem o acesso, o B perde o pet, mas a lista dele guarda o que ele escreveu', async () => {
    await prisma.patientAccess.updateMany({
      where: { patientId: ids.patient, userId: B, revokedAt: null },
      data: { revokedAt: new Date() },
    })

    expect(await patients.findById(ids.patient, B)).toBeNull()
    expect(await visits.findById(ids.visit, B)).toBeNull()
    expect(await guardians.findById(ids.guardian, B)).toBeNull()
    expect(
      await new PrismaConsentRepository(prisma).findPatient(ids.patient, B),
    ).toBeNull()
    expect((await visits.search(B, { page: 1, pageSize: 20 })).total).toBe(1)
  })

  it('só um acesso ativo por pet e usuário', async () => {
    await grantToB()
    await expect(grantToB()).rejects.toThrow()
  })
})
