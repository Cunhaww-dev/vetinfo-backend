-- CreateTable
CREATE TABLE "patient_accesses" (
    "id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "granted_by_id" TEXT NOT NULL,
    "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "patient_accesses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_accesses_user_id_idx" ON "patient_accesses"("user_id");

-- CreateIndex
CREATE INDEX "patient_accesses_patient_id_idx" ON "patient_accesses"("patient_id");

-- AddForeignKey
ALTER TABLE "patient_accesses" ADD CONSTRAINT "patient_accesses_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_accesses" ADD CONSTRAINT "patient_accesses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_accesses" ADD CONSTRAINT "patient_accesses_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Só um acesso ativo por pet e usuário. Tirar o acesso libera dar de novo.
CREATE UNIQUE INDEX "patient_accesses_patient_id_user_id_active_key" ON "patient_accesses"("patient_id", "user_id") WHERE "revoked_at" IS NULL;

-- Cada pet que já existe dá acesso a quem cadastrou, desde o cadastro
INSERT INTO "patient_accesses" ("id", "patient_id", "user_id", "granted_by_id", "granted_at")
SELECT gen_random_uuid(), "id", "user_id", "user_id", "created_at" FROM "patients";
