-- AlterTable
ALTER TABLE "users" ADD COLUMN     "type_confirmed_at" TIMESTAMP(3);

-- Quem já tem conta escolheu o tipo no cadastro com senha
UPDATE "users" SET "type_confirmed_at" = "created_at";
