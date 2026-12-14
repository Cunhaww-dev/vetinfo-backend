import { z } from 'zod'
import type { ZodOpenApiPathsObject } from 'zod-openapi'
import {
  badRequest,
  error,
  json,
  unauthorized,
  uuid,
} from '../../../shared/docs/responses.ts'
import { MAX_SPECIALTIES, SPECIALTIES } from '../domain/specialties.ts'
import {
  activateCrmvSchema,
  confirmTypeSchema,
  setPasswordSchema,
  registerUserSchema,
  updateProfileSchema,
} from '../user.schema.ts'

const userSchema = z
  .object({
    id: uuid,
    name: z.string().meta({ example: 'João Silva' }),
    email: z.email().meta({ example: 'joao@test.com' }),
    type: z.enum(['professional', 'student', 'guardian']).meta({
      description: 'guardian = tutor: vê os próprios pets e escolhe os vets',
    }),
    crmv: z.string().nullable().meta({ example: 'RJ54321' }),
    crmvActivatedAt: z.iso.datetime().nullable().meta({
      description: 'Quando o CRMV foi validado. null = estudante',
    }),
    typeConfirmedAt: z.iso.datetime().nullable().meta({
      description:
        'Quando a pessoa escolheu o tipo. null = entrou pelo Google e ainda não passou pelo primeiro acesso',
    }),
    phone: z.string().nullable().meta({ example: '21999990000' }),
    clinic: z.string().nullable().meta({ example: 'Clínica Patas' }),
    city: z.string().nullable().meta({ example: 'Niterói' }),
    state: z.string().nullable().meta({ example: 'RJ' }),
    specialties: z.array(z.enum(SPECIALTIES)).meta({
      example: ['small-animals', 'wild-and-exotic'],
      description: `Áreas de atuação, até ${MAX_SPECIALTIES}`,
    }),
    bio: z.string().nullable(),
    photoUrl: z.string().nullable().meta({
      example: '/users/me/photo?v=1f2e3d',
      description: 'Rota da foto (pede a sessão). null = sem foto',
    }),
    createdAt: z.iso.datetime().meta({ description: 'Data do cadastro' }),
  })
  .meta({ id: 'User' })

const photoBody = {
  content: {
    'multipart/form-data': {
      schema: z.object({ file: z.string().meta({ format: 'binary' }) }),
    },
  },
}

const signInSchema = z.object({
  email: z.email().meta({ example: 'joao@test.com' }),
  password: z.string().meta({ example: '12345678' }),
})

export const userPaths: ZodOpenApiPathsObject = {
  '/users': {
    post: {
      tags: ['Users'],
      operationId: 'registerUser',
      summary: 'Cadastra uma conta e envia o e-mail de confirmação',
      description:
        '`professional` exige CRMV: UF + 1 a 6 números, com `S` no fim na inscrição secundária (ex.: `RJ54321`, `SP1234S`). `student` e `guardian` entram sem CRMV.\n\n' +
        'Não faz login. A conta nasce com o e-mail sem confirmar, e o login responde 403 `EMAIL_NOT_VERIFIED` até a pessoa clicar no link do e-mail. ' +
        'O link abre `/verify-email?token=...` no front. Com `returnTo` (ex.: `/convite/K7MXQ2PA9R`), o link leva `next` com esse caminho.',
      security: [],
      requestBody: {
        content: { 'application/json': { schema: registerUserSchema } },
      },
      responses: {
        '201': json('Usuário criado', userSchema),
        '400': badRequest,
        '409': error('E-mail já cadastrado (EMAIL_ALREADY_IN_USE)'),
        '422': error(
          'CRMV faltando ou fora do formato (CRMV_REQUIRED_FOR_PROFESSIONAL, INVALID_CRMV_FORMAT)',
        ),
      },
    },
  },
  '/users/me': {
    get: {
      tags: ['Users'],
      operationId: 'getMe',
      summary: 'Perfil do usuário logado',
      responses: {
        '200': json('O usuário', userSchema),
        '401': unauthorized,
      },
    },
    patch: {
      tags: ['Users'],
      operationId: 'updateProfile',
      summary: 'O usuário edita o próprio perfil',
      description:
        'Só os campos enviados mudam. `null` ou `""` apaga o campo (menos o nome).\n\n' +
        'O e-mail, o tipo e o CRMV não mudam por aqui: um campo fora da lista dá 400. ' +
        'O CRMV validado não muda mais. O estudante vira profissional por `PATCH /users/me/crmv`.',
      requestBody: {
        content: { 'application/json': { schema: updateProfileSchema } },
      },
      responses: {
        '200': json('O usuário atualizado', userSchema),
        '400': badRequest,
        '401': unauthorized,
        '422': error(
          'Nome curto ou UF que não existe (INVALID_PROFILE), ou telefone inválido (INVALID_PHONE)',
        ),
      },
    },
  },
  '/users/me/photo': {
    put: {
      tags: ['Users'],
      operationId: 'changeUserPhoto',
      summary: 'Envia ou troca a foto do usuário',
      description:
        'Corpo em `multipart/form-data`, com a imagem no campo `file`. JPEG, PNG ou WEBP, até 5 MB. A foto antiga é apagada.',
      requestBody: photoBody,
      responses: {
        '200': json('O usuário com o photoUrl novo', userSchema),
        '400': error('Sem arquivo no campo file (FILE_REQUIRED)'),
        '401': unauthorized,
        '413': error('Imagem maior que 5 MB (FILE_TOO_LARGE)'),
        '422': error('Não é JPEG, PNG nem WEBP (INVALID_PHOTO_TYPE)'),
      },
    },
    get: {
      tags: ['Users'],
      operationId: 'getUserPhoto',
      summary: 'Mostra a foto do usuário',
      responses: {
        '200': {
          description: 'A imagem',
          content: {
            'image/*': { schema: z.string().meta({ format: 'binary' }) },
          },
        },
        '401': unauthorized,
        '404': error('O usuário não tem foto (PHOTO_NOT_FOUND)'),
      },
    },
    delete: {
      tags: ['Users'],
      operationId: 'removeUserPhoto',
      summary: 'Tira a foto do usuário',
      description: 'Sem foto, responde 200 do mesmo jeito.',
      responses: {
        '200': json('O usuário sem foto', userSchema),
        '401': unauthorized,
      },
    },
  },
  '/users/me/crmv': {
    patch: {
      tags: ['Users'],
      operationId: 'activateCrmv',
      summary: 'Estudante ativa o CRMV e vira professional',
      description:
        'Não tem volta. Os atendimentos antigos continuam `student`.',
      requestBody: {
        content: { 'application/json': { schema: activateCrmvSchema } },
      },
      responses: {
        '200': json('O usuário, agora professional', userSchema),
        '400': badRequest,
        '401': unauthorized,
        '409': error('O CRMV já foi ativado (CRMV_ALREADY_ACTIVATED)'),
        '422': error('CRMV fora do formato (INVALID_CRMV_FORMAT)'),
      },
    },
  },
  '/users/me/type': {
    post: {
      tags: ['Users'],
      operationId: 'confirmUserType',
      summary: 'Primeiro acesso: estudante, profissional ou tutor',
      description:
        'Só para a conta criada pelo Google, que nasce `student` e com `typeConfirmedAt` null. Com o `crmv`, vira professional. Com `crmv: null`, segue estudante. Com `guardian: true`, vira tutor (o `crmv` não conta). Acontece uma vez só.',
      requestBody: {
        content: { 'application/json': { schema: confirmTypeSchema } },
      },
      responses: {
        '200': json('O usuário com o tipo confirmado', userSchema),
        '400': badRequest,
        '401': unauthorized,
        '409': error('O tipo já foi escolhido (TYPE_ALREADY_CONFIRMED)'),
        '422': error('CRMV fora do formato (INVALID_CRMV_FORMAT)'),
      },
    },
  },
  '/users/me/password': {
    post: {
      tags: ['Users'],
      operationId: 'setUserPassword',
      summary: 'Cria a primeira senha (conta do Google)',
      description:
        'Para quem entrou pelo Google e ainda não tem senha. Não pede a senha atual. Depois disso, a pessoa entra com o Google ou com e-mail e senha. Para trocar uma senha que já existe, use `/api/auth/change-password`.',
      requestBody: {
        content: { 'application/json': { schema: setPasswordSchema } },
      },
      responses: {
        '204': { description: 'Senha criada' },
        '400': badRequest,
        '401': unauthorized,
        '409': error('A conta já tem senha (PASSWORD_ALREADY_SET)'),
      },
    },
  },
  // As 3 rotas abaixo são do better-auth. Elas estão aqui só para a doc ficar completa.
  '/api/auth/sign-in/email': {
    post: {
      tags: ['Auth'],
      operationId: 'signIn',
      summary: 'Login',
      description:
        'Grava o cookie de sessão. E-mail inexistente e senha errada dão a mesma resposta (401).\n\n' +
        'O token não vem no corpo, só no cookie httpOnly. Assim um script de XSS não consegue ler o token.',
      security: [],
      requestBody: {
        content: { 'application/json': { schema: signInSchema } },
      },
      responses: {
        '200': json(
          'Sessão criada. O cookie vem no Set-Cookie',
          z.object({ redirect: z.boolean(), user: z.looseObject({}) }),
        ),
        '401': { description: 'E-mail ou senha errados' },
      },
    },
  },
  '/api/auth/get-session': {
    get: {
      tags: ['Auth'],
      operationId: 'getSession',
      summary: 'Sessão atual',
      responses: {
        '200': json(
          'A sessão e o usuário, ou null sem sessão',
          z
            .object({ session: z.looseObject({}), user: z.looseObject({}) })
            .nullable(),
        ),
      },
    },
  },
  '/api/auth/sign-out': {
    post: {
      tags: ['Auth'],
      operationId: 'signOut',
      summary: 'Logout',
      requestBody: {
        content: { 'application/json': { schema: z.object({}) } },
      },
      responses: {
        '200': json('Sessão encerrada', z.object({ success: z.boolean() })),
      },
    },
  },
}
