import type { PrismaClient } from '../../../generated/prisma/client.ts'
import { LIVE } from '../../../shared/prisma/not-deleted.ts'
import type { AccessRequestRepository } from '../domain/access-request-repository.ts'

const VET_FIELDS = {
  name: true,
  crmv: true,
  clinic: true,
  city: true,
  state: true,
}

export class PrismaAccessRequestRepository implements AccessRequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  create(input: {
    vetId: string
    guardianEmail: string
    message: string | null
  }) {
    return this.prisma.accessRequest.create({ data: input })
  }

  findPending(vetId: string, guardianEmail: string) {
    return this.prisma.accessRequest.findFirst({
      where: { vetId, guardianEmail, status: 'pending' },
    })
  }

  countPending(vetId: string) {
    return this.prisma.accessRequest.count({
      where: { vetId, status: 'pending' },
    })
  }

  listByVet(vetId: string) {
    return this.prisma.accessRequest.findMany({
      where: { vetId },
      include: { vet: { select: VET_FIELDS } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  listPendingForEmail(guardianEmail: string) {
    return this.prisma.accessRequest.findMany({
      where: { guardianEmail, status: 'pending' },
      include: { vet: { select: VET_FIELDS } },
      orderBy: { createdAt: 'desc' },
    })
  }

  findById(id: string) {
    return this.prisma.accessRequest.findUnique({ where: { id } })
  }

  async findVetName(vetId: string) {
    const vet = await this.prisma.user.findUniqueOrThrow({
      where: { id: vetId },
      select: { name: true },
    })
    return vet.name
  }

  async ownedPetIds(userId: string, patientIds: string[]) {
    const rows = await this.prisma.patient.findMany({
      where: { id: { in: patientIds }, ownerId: userId, ...LIVE },
      select: { id: true },
    })
    return rows.map((row) => row.id)
  }

  async decide(id: string, status: 'declined' | 'cancelled') {
    const done = await this.prisma.accessRequest.updateMany({
      where: { id, status: 'pending' },
      data: { status, decidedAt: new Date() },
    })
    return done.count > 0
  }

  // O where status = pending é a trava contra 2 respostas ao mesmo tempo
  async approve(
    request: { id: string; vetId: string },
    patientIds: string[],
    grantedById: string,
  ) {
    const now = new Date()
    return this.prisma.$transaction(async (tx) => {
      const done = await tx.accessRequest.updateMany({
        where: { id: request.id, status: 'pending' },
        data: { status: 'approved', decidedAt: now },
      })
      if (done.count === 0) return false

      const active = await tx.patientAccess.findMany({
        where: {
          patientId: { in: patientIds },
          userId: request.vetId,
          revokedAt: null,
        },
        select: { patientId: true },
      })
      const has = new Set(active.map((a) => a.patientId))
      await tx.patientAccess.createMany({
        data: patientIds
          .filter((id) => !has.has(id))
          .map((patientId) => ({
            patientId,
            userId: request.vetId,
            grantedById,
            grantedAt: now,
          })),
      })
      return true
    })
  }
}
