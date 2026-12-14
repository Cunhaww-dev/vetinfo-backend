import type {
  PatientInvite as InviteRow,
  PrismaClient,
} from '../../../generated/prisma/client.ts'
import { LIVE } from '../../../shared/prisma/not-deleted.ts'
import { livePatientOf } from '../../../shared/prisma/patient-access.ts'
import { PatientInvite } from '../domain/invite-entity.ts'
import type {
  InvitePatient,
  InviteRepository,
} from '../domain/invite-repository.ts'

const PATIENT_FIELDS = {
  id: true,
  name: true,
  ownerId: true,
  breed: { select: { name: true, species: { select: { name: true } } } },
  guardian: { select: { name: true, email: true, deletedAt: true } },
}

type PatientRow = {
  id: string
  name: string
  ownerId: string | null
  breed: { name: string; species: { name: string } }
  guardian: { name: string; email: string; deletedAt: Date | null } | null
}

const toPatient = (row: PatientRow): InvitePatient => ({
  id: row.id,
  name: row.name,
  ownerId: row.ownerId,
  breed: row.breed.name,
  species: row.breed.species.name,
  // O tutor apagado não conta
  guardian:
    row.guardian && !row.guardian.deletedAt && row.guardian.email
      ? { name: row.guardian.name, email: row.guardian.email }
      : null,
})

const toDomain = (row: InviteRow) => PatientInvite.restore(row)

// Ainda vale: não usado, não revogado, não vencido
const open = (now: Date) => ({
  usedAt: null,
  revokedAt: null,
  expiresAt: { gt: now },
})

export class PrismaInviteRepository implements InviteRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findInviter(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, crmv: true },
    })
  }

  async findPatientForVet(patientId: string, userId: string) {
    const row = await this.prisma.patient.findFirst({
      where: { id: patientId, ...livePatientOf(userId) },
      select: PATIENT_FIELDS,
    })
    return row ? toPatient(row) : null
  }

  async findPatientOfOwner(patientId: string, userId: string) {
    const row = await this.prisma.patient.findFirst({
      where: { id: patientId, ownerId: userId, ...LIVE },
      select: PATIENT_FIELDS,
    })
    return row ? toPatient(row) : null
  }

  async create(invite: PatientInvite): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.patientInvite.updateMany({
        where: {
          patientId: invite.patientId,
          kind: invite.kind,
          ...open(invite.createdAt),
        },
        data: { revokedAt: invite.createdAt },
      }),
      this.prisma.patientInvite.create({
        data: {
          id: invite.id,
          kind: invite.kind,
          patientId: invite.patientId,
          createdById: invite.createdById,
          codeHash: invite.codeHash,
          expiresAt: invite.expiresAt,
          createdAt: invite.createdAt,
        },
      }),
    ])
  }

  async findByCodeHash(codeHash: string) {
    const row = await this.prisma.patientInvite.findUnique({
      where: { codeHash },
      include: {
        patient: { select: { ...PATIENT_FIELDS, deletedAt: true } },
        createdBy: { select: { name: true, crmv: true } },
      },
    })
    // O pet apagado leva o convite junto
    if (!row || row.patient.deletedAt) return null

    const { patient, createdBy, ...invite } = row
    return {
      invite: toDomain(invite),
      patient: toPatient(patient),
      createdBy,
    }
  }

  // As 2 escritas só valem juntas. O where de cada uma é a trava contra 2 pedidos
  // ao mesmo tempo: se o convite já foi usado ou o pet já tem dono, nada muda.
  async acceptOwner(invite: PatientInvite, userId: string): Promise<boolean> {
    const now = new Date()
    return this.prisma
      .$transaction(async (tx) => {
        const used = await tx.patientInvite.updateMany({
          where: { id: invite.id, ...open(now) },
          data: { usedAt: now, usedById: userId },
        })
        if (used.count === 0) return false

        const owned = await tx.patient.updateMany({
          where: { id: invite.patientId, ownerId: null, ...LIVE },
          data: { ownerId: userId, ownedAt: now },
        })
        if (owned.count === 0) throw new OwnerRace()
        return true
      })
      .catch((error) => {
        if (error instanceof OwnerRace) return false
        throw error
      })
  }

  // O vet ganha o acesso, dado pelo tutor que criou o convite.
  // Se ele já tem acesso, o convite só fecha.
  async acceptVet(invite: PatientInvite, userId: string): Promise<boolean> {
    const now = new Date()
    return this.prisma.$transaction(async (tx) => {
      const used = await tx.patientInvite.updateMany({
        where: { id: invite.id, ...open(now) },
        data: { usedAt: now, usedById: userId },
      })
      if (used.count === 0) return false

      const active = await tx.patientAccess.count({
        where: { patientId: invite.patientId, userId, revokedAt: null },
      })
      if (active === 0)
        await tx.patientAccess.create({
          data: {
            patientId: invite.patientId,
            userId,
            grantedById: invite.createdById,
            grantedAt: now,
          },
        })
      return true
    })
  }
}

// Desfaz a transação: o convite volta a ficar aberto se o pet já tinha dono
class OwnerRace extends Error {}
