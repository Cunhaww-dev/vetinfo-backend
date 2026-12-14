import type { PrismaClient } from '../../../generated/prisma/client.ts'
import {
  LIVE,
  LIVE_VACCINE,
  LIVE_VISIT,
} from '../../../shared/prisma/not-deleted.ts'
import type {
  MyPetReader,
  PetAccess,
  PetFile,
  PetRecord,
  SummaryVaccine,
} from '../domain/my-pet-reader.ts'

const toVaccine = (v: {
  name: string
  appliedAt: Date
  nextDoseAt: Date | null
  manufacturer: string | null
  batch: string | null
}): SummaryVaccine => ({
  name: v.name,
  appliedAt: v.appliedAt,
  nextDoseAt: v.nextDoseAt,
  manufacturer: v.manufacturer,
  batch: v.batch,
})

// Quem chama já conferiu que o pet é do tutor (findOwnedBy)
export class PrismaMyPetReader implements MyPetReader {
  constructor(private readonly prisma: PrismaClient) {}

  async listAccesses(patientId: string): Promise<PetAccess[]> {
    const rows = await this.prisma.patientAccess.findMany({
      where: { patientId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            crmv: true,
            clinic: true,
            city: true,
            state: true,
          },
        },
        grantedBy: { select: { id: true, name: true } },
      },
      orderBy: { grantedAt: 'desc' },
    })
    const active = rows.filter((row) => !row.revokedAt)
    const revoked = rows.filter((row) => row.revokedAt)
    return [...active, ...revoked].map((row) => ({
      id: row.id,
      vet: row.user,
      grantedAt: row.grantedAt,
      grantedBy: row.grantedBy,
      revokedAt: row.revokedAt,
    }))
  }

  async revokeAccess(patientId: string, accessId: string): Promise<boolean> {
    const { count } = await this.prisma.patientAccess.updateMany({
      where: { id: accessId, patientId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    return count > 0
  }

  async record(patientId: string): Promise<PetRecord> {
    const visits = await this.prisma.visit.findMany({
      where: { patientId, ...LIVE },
      orderBy: [{ visitedAt: 'desc' }, { createdAt: 'desc' }],
      include: {
        user: { select: { name: true, crmv: true } },
        soap: { select: { assessment: true, plan: true } },
        medications: { where: LIVE, orderBy: { startDate: 'desc' } },
        vaccines: { where: LIVE, orderBy: { appliedAt: 'desc' } },
        attachments: {
          where: LIVE,
          orderBy: { createdAt: 'desc' },
          include: { type: true },
        },
      },
    })
    const otherVaccines = await this.prisma.vaccine.findMany({
      where: { patientId, visitId: null, ...LIVE_VACCINE },
      orderBy: { appliedAt: 'desc' },
    })

    return {
      visits: visits.map((visit) => ({
        id: visit.id,
        visitedAt: visit.visitedAt,
        type: visit.type,
        finished: visit.finishedAt !== null,
        author: visit.user,
        weightKg: visit.weightKg,
        diagnosis: visit.soap?.assessment ?? null,
        orientations: visit.soap?.plan ?? null,
        medications: visit.medications.map((m) => ({
          name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          route: m.route,
          startDate: m.startDate,
          endDate: m.endDate,
          continuousUse: m.continuousUse,
          stoppedAt: m.stoppedAt,
          notes: m.notes,
        })),
        vaccines: visit.vaccines.map(toVaccine),
        attachments: visit.attachments.map((a) => ({
          id: a.id,
          type: a.type.name,
          fileName: a.fileName,
          contentType: a.contentType,
          sizeBytes: a.sizeBytes,
          description: a.description,
          createdAt: a.createdAt,
        })),
      })),
      otherVaccines: otherVaccines.map(toVaccine),
    }
  }

  async findAttachment(
    patientId: string,
    attachmentId: string,
  ): Promise<PetFile | null> {
    return this.prisma.attachment.findFirst({
      where: {
        id: attachmentId,
        deletedAt: null,
        visit: { patientId, ...LIVE_VISIT },
      },
      select: { fileName: true, contentType: true, storageKey: true },
    })
  }
}
