-- CreateEnum
CREATE TYPE "InviteKind" AS ENUM ('owner', 'vet');

-- AlterEnum
ALTER TYPE "UserType" ADD VALUE 'guardian';

-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "owned_at" TIMESTAMP(3),
ADD COLUMN     "owner_id" TEXT;

-- CreateTable
CREATE TABLE "patient_invites" (
    "id" TEXT NOT NULL,
    "kind" "InviteKind" NOT NULL,
    "patient_id" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "used_by_id" TEXT,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "patient_invites_code_hash_key" ON "patient_invites"("code_hash");

-- CreateIndex
CREATE INDEX "patient_invites_patient_id_idx" ON "patient_invites"("patient_id");

-- CreateIndex
CREATE INDEX "patients_owner_id_idx" ON "patients"("owner_id");

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_invites" ADD CONSTRAINT "patient_invites_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_invites" ADD CONSTRAINT "patient_invites_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_invites" ADD CONSTRAINT "patient_invites_used_by_id_fkey" FOREIGN KEY ("used_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
