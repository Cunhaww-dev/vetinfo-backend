import type {
  Patient as PatientRow,
  PrismaClient,
  BodyConditionScale as ScaleRow,
} from '../../../generated/prisma/client.ts'
import { scaleFromRow } from '../../../shared/prisma/body-condition-scale.ts'
import { LIVE } from '../../../shared/prisma/not-deleted.ts'
import { livePatientOf } from '../../../shared/prisma/patient-access.ts'
import type {
  PatientChange,
  PatientChangeRecord,
  PatientFieldChange,
} from '../domain/patient-change.ts'
import { Patient, type PatientBreed } from '../domain/patient-entity.ts'
import type { PatientRepository } from '../domain/patient-repository.ts'

// O paciente sempre vem com a raça e a espécie (com a escala do escore)
const BREED_FIELDS = {
  id: true,
  name: true,
  species: { select: { id: true, name: true, bodyConditionScale: true } },
}

type BreedRow = {
  id: string
  name: string
  species: { id: string; name: string; bodyConditionScale: ScaleRow }
}

const toBreed = (row: BreedRow): PatientBreed => ({
  ...row,
  species: {
    ...row.species,
    bodyConditionScale: scaleFromRow(row.species.bodyConditionScale),
  },
})
const WITH_BREED = { breed: { select: BREED_FIELDS } }

export class PrismaPatientRepository implements PatientRepository {
  constructor(private readonly prisma: PrismaClient) {}

  // O vet que cadastra ganha o primeiro acesso, na mesma escrita.
  // O tutor que cadastra vira o dono: ele vê o pet pelo ownerId, sem acesso de vet.
  async create(patient: Patient): Promise<void> {
    const byOwner = patient.ownerId !== null
    await this.prisma.patient.create({
      data: {
        ...this.toRow(patient),
        id: patient.id,
        userId: patient.userId,
        createdAt: patient.createdAt, // a mesma data que a resposta mostra
        ...(byOwner
          ? { ownerId: patient.ownerId, ownedAt: patient.createdAt }
          : {
              accesses: {
                create: {
                  userId: patient.userId,
                  grantedById: patient.userId,
                  grantedAt: patient.createdAt,
                },
              },
            }),
      },
    })
  }

  async update(patient: Patient, change?: PatientChangeRecord): Promise<void> {
    const changes = change?.changes.length ? change : undefined
    await this.prisma.patient.update({
      where: { id: patient.id },
      data: {
        ...this.toRow(patient),
        ...(changes && {
          changes: {
            create: { userId: changes.userId, changes: changes.changes },
          },
        }),
      },
    })
  }

  async listChanges(patientId: string): Promise<PatientChange[]> {
    const rows = await this.prisma.patientChange.findMany({
      where: { patientId },
      include: { user: { select: { id: true, name: true, crmv: true } } },
      orderBy: { changedAt: 'desc' },
    })
    return rows.map((row) => ({
      id: row.id,
      changedAt: row.changedAt,
      user: row.user,
      changes: row.changes as PatientFieldChange[],
    }))
  }

  async findById(id: string, userId: string): Promise<Patient | null> {
    const row = await this.prisma.patient.findFirst({
      where: { id, ...livePatientOf(userId) },
      include: WITH_BREED,
    })
    return row ? this.toDomain(row) : null
  }

  async listByUser(
    userId: string,
    filters: { guardianId?: string | undefined },
  ): Promise<Patient[]> {
    const rows = await this.prisma.patient.findMany({
      where: {
        ...livePatientOf(userId),
        ...(filters.guardianId && { guardianId: filters.guardianId }),
      },
      include: WITH_BREED,
      orderBy: { name: 'asc' },
    })
    return rows.map((row) => this.toDomain(row))
  }

  async findOwnedBy(id: string, ownerId: string): Promise<Patient | null> {
    const row = await this.prisma.patient.findFirst({
      where: { id, ownerId, ...LIVE },
      include: WITH_BREED,
    })
    return row ? this.toDomain(row) : null
  }

  async listOwnedBy(ownerId: string): Promise<Patient[]> {
    const rows = await this.prisma.patient.findMany({
      where: { ownerId, ...LIVE },
      include: WITH_BREED,
      orderBy: { name: 'asc' },
    })
    return rows.map((row) => this.toDomain(row))
  }

  async findBreed(breedId: string): Promise<PatientBreed | null> {
    const row = await this.prisma.breed.findUnique({
      where: { id: breedId },
      select: BREED_FIELDS,
    })
    return row ? toBreed(row) : null
  }

  async guardianExists(guardianId: string, userId: string): Promise<boolean> {
    const count = await this.prisma.guardian.count({
      where: { id: guardianId, userId, ...LIVE },
    })
    return count > 0
  }

  async microchipInUse(
    microchip: string,
    userId: string,
    exceptId?: string,
  ): Promise<boolean> {
    const count = await this.prisma.patient.count({
      where: {
        microchip,
        userId,
        ...LIVE,
        ...(exceptId && { NOT: { id: exceptId } }),
      },
    })
    return count > 0
  }

  // As 2 escritas andam juntas: o paciente some e nenhum código continua mostrando ele.
  // O código com outros pacientes também cai: o vet cria um novo, sem o apagado.
  async softDelete(id: string, userId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const now = new Date()
      const { count } = await tx.patient.updateMany({
        // O pet com tutor dono não é apagado pelo vet: ele é do tutor
        where: { id, userId, ownerId: null, ...LIVE },
        data: { deletedAt: now },
      })
      if (count === 0) return false

      await tx.share.updateMany({
        where: { userId, revokedAt: null, items: { some: { patientId: id } } },
        data: { revokedAt: now },
      })
      return true
    })
  }

  // Os campos que o usuário pode mudar. O id, o dono e o createdAt nunca mudam.
  private toRow(patient: Patient) {
    return {
      guardianId: patient.guardianId,
      breedId: patient.breed.id,
      name: patient.name,
      sex: patient.sex,
      neutered: patient.neutered,
      coatColor: patient.coatColor,
      birthDate: patient.birthDate,
      microchip: patient.microchip,
      photoKey: patient.photoKey,
    }
  }

  private toDomain(row: PatientRow & { breed: BreedRow }): Patient {
    return Patient.restore({
      id: row.id,
      userId: row.userId,
      guardianId: row.guardianId,
      breed: toBreed(row.breed),
      name: row.name,
      sex: row.sex,
      neutered: row.neutered,
      coatColor: row.coatColor,
      birthDate: row.birthDate,
      microchip: row.microchip,
      createdAt: row.createdAt,
      photoKey: row.photoKey,
      ownerId: row.ownerId,
    })
  }
}
