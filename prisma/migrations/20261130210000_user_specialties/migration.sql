-- A área de atuação vira uma lista fechada (slugs), para a busca de vets por área.
-- A coluna de texto livre ainda não estava em produção: só sai.
ALTER TABLE "users" ADD COLUMN "specialties" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "users" DROP COLUMN "specialty";
