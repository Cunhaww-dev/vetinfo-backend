-- CreateTable
CREATE TABLE "patient_changes" (
    "id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "patient_changes_patient_id_changed_at_idx" ON "patient_changes"("patient_id", "changed_at");

-- AddForeignKey
ALTER TABLE "patient_changes" ADD CONSTRAINT "patient_changes_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_changes" ADD CONSTRAINT "patient_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
