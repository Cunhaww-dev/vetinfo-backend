import { createDocument } from 'zod-openapi'
import { catalogPaths } from '../../modules/catalog/infra/catalog.docs.ts'
import { sharePaths } from '../../modules/shares/infra/share.docs.ts'
import { consentPaths } from '../../modules/consents/infra/consent.docs.ts'
import { attachmentPaths } from '../../modules/attachments/infra/attachment.docs.ts'
import { vaccinePaths } from '../../modules/vaccines/infra/vaccine.docs.ts'
import { notificationPaths } from '../../modules/notifications/infra/notification.docs.ts'
import { medicationPaths } from '../../modules/medications/infra/medication.docs.ts'
import { guardianPaths } from '../../modules/guardians/infra/guardian.docs.ts'
import { patientPaths } from '../../modules/patients/infra/patient.docs.ts'
import { userPaths } from '../../modules/users/infra/user.docs.ts'
import { invitePaths } from '../../modules/invites/infra/invite.docs.ts'
import { accessRequestPaths } from '../../modules/access-requests/infra/access-request.docs.ts'
import { myPetPaths } from '../../modules/my-pets/infra/my-pet.docs.ts'
import { visitPaths } from '../../modules/visits/infra/visit.docs.ts'

// O Zod gera um regex gigante para e-mail, UUID e data. O Swagger UI tenta montar
// um exemplo a partir desse regex e mostra lixo. Com o format (email, uuid, date-time),
// o regex não acrescenta nada para quem lê a doc. O Zod continua validando igual.
function cleanSchema({ jsonSchema }: { jsonSchema: Record<string, unknown> }) {
  if (jsonSchema.format && jsonSchema.pattern) delete jsonSchema.pattern

  // z.int() vira mínimo e máximo de -9007199254740991 a 9007199254740991
  if (jsonSchema.minimum === Number.MIN_SAFE_INTEGER) delete jsonSchema.minimum
  if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) delete jsonSchema.maximum
}

// Cada módulo descreve as próprias rotas. Aqui só junta tudo num documento.
export const openApiDocument = createDocument(
  {
    openapi: '3.1.0',
    info: {
      title: 'VetInfo API',
      version: '0.1.0',
      description:
        'Prontuário clínico digital para veterinários autônomos.\n\n' +
        '**Como testar aqui:** chame `POST /api/auth/sign-in/email`. O better-auth grava o cookie de sessão no navegador, e as outras rotas passam a funcionar.\n\n' +
        '**Escopo:** o registro de outro usuário sempre responde 404, como se não existisse.',
    },
    servers: [{ url: '/', description: 'Este servidor' }],
    // Sessão por cookie (better-auth). Rotas públicas sobrescrevem com security: []
    security: [{ cookieAuth: [] }],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'better-auth.session_token',
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Sessão (rotas do better-auth)' },
      { name: 'Users', description: 'Usuários e CRMV' },
      { name: 'Notifications', description: 'Avisos e o que já foi lido' },
      { name: 'Catalog', description: 'Espécies e raças' },
      { name: 'Guardians', description: 'Tutores' },
      { name: 'Patients', description: 'Pacientes' },
      {
        name: 'Invites',
        description: 'Convites: o tutor vira dono do pet, e o vet ganha acesso',
      },
      {
        name: 'Access requests',
        description:
          'O vet pede para ver os pets de um tutor, e o tutor escolhe',
      },
      { name: 'My pets', description: 'A área do tutor: os pets dele' },
      { name: 'Visits', description: 'Atendimentos, sinais vitais e SOAP' },
      {
        name: 'Medications',
        description: 'Medicações prescritas no atendimento',
      },
      { name: 'Vaccines', description: 'Vacinas e próximas doses' },
      {
        name: 'Attachments',
        description: 'Anexos clínicos (exames, laudos, imagens)',
      },
      { name: 'Consents', description: 'Consentimento do tutor para estudo' },
      {
        name: 'Shares',
        description: 'Códigos de acesso para o tutor e para estudo',
      },
    ],
    paths: {
      ...userPaths,
      ...catalogPaths,
      ...guardianPaths,
      ...patientPaths,
      ...visitPaths,
      ...medicationPaths,
      ...vaccinePaths,
      ...notificationPaths,
      ...attachmentPaths,
      ...consentPaths,
      ...sharePaths,
      ...invitePaths,
      ...accessRequestPaths,
      ...myPetPaths,
    },
  },
  { override: cleanSchema },
)
