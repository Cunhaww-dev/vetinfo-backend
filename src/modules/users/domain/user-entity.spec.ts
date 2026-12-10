import { describe, expect, it } from 'vitest'
import { User } from './user-entity.ts'

function student() {
  return User.restore({
    id: 'user-1',
    name: 'Ana',
    email: 'ana@test.com',
    type: 'student',
    crmv: null,
    createdAt: new Date('2026-01-01'),
    crmvActivatedAt: null,
  })
}

describe('User.activateCrmv', () => {
  it('estudante vira profissional com o CRMV normalizado', () => {
    const result = student().activateCrmv(' sp12345 ')

    expect(result.isRight()).toBe(true)
    const user = result.value as User
    expect(user.type).toBe('professional')
    expect(user.crmv).toBe('SP12345')
    expect(user.crmvActivatedAt).toBeInstanceOf(Date)
  })

  it('mantém o id, o nome e a data de cadastro', () => {
    const user = student().activateCrmv('SP12345').value as User

    expect(user.id).toBe('user-1')
    expect(user.name).toBe('Ana')
    expect(user.createdAt).toEqual(new Date('2026-01-01'))
  })

  it('recusa CRMV fora do formato UF + números', () => {
    const result = student().activateCrmv('12345')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toMatchObject({ code: 'INVALID_CRMV_FORMAT' })
  })

  it('aceita a inscrição secundária, com S no fim', () => {
    expect(student().activateCrmv('rj1234s').isRight()).toBe(true)
  })

  it('recusa UF que não existe e número com mais de 6 dígitos', () => {
    expect(student().activateCrmv('XX12345').isLeft()).toBe(true)
    expect(student().activateCrmv('SP1234567').isLeft()).toBe(true)
  })

  it('recusa o CRMV de zootecnista', () => {
    expect(student().activateCrmv('SP12345/Z').isLeft()).toBe(true)
  })

  it('profissional não ativa de novo (sem volta)', () => {
    const professional = student().activateCrmv('SP12345').value as User
    const result = professional.activateCrmv('RJ999')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toMatchObject({ code: 'CRMV_ALREADY_ACTIVATED' })
  })
})

describe('User.updateProfile', () => {
  it('muda o nome e o perfil, com o telefone só em números e a UF em maiúscula', () => {
    const result = student().updateProfile({
      name: ' Ana Souza ',
      phone: '(21) 99999-0000',
      clinic: 'Clínica Patas',
      city: 'Niterói',
      state: 'rj',
    })

    expect(result.isRight()).toBe(true)
    const user = result.value as User
    expect(user.name).toBe('Ana Souza')
    expect(user.profile).toMatchObject({
      phone: '21999990000',
      clinic: 'Clínica Patas',
      city: 'Niterói',
      state: 'RJ',
    })
  })

  it('mantém o que não foi enviado e apaga o que veio vazio', () => {
    const user = student().updateProfile({ clinic: 'Patas', bio: 'Oi' })
      .value as User

    const updated = user.updateProfile({ bio: '  ' }).value as User

    expect(updated.profile.clinic).toBe('Patas')
    expect(updated.profile.bio).toBeNull()
  })

  it('não mexe no e-mail, no tipo nem no CRMV', () => {
    const professional = student().activateCrmv('SP12345').value as User

    const user = professional.updateProfile({ name: 'Ana B' }).value as User

    expect(user.email).toBe('ana@test.com')
    expect(user.type).toBe('professional')
    expect(user.crmv).toBe('SP12345')
  })

  it('recusa nome curto, telefone sem DDD e UF que não existe', () => {
    expect(student().updateProfile({ name: 'An' }).value).toMatchObject({
      code: 'INVALID_PROFILE',
    })
    expect(student().updateProfile({ phone: '999990000' }).value).toMatchObject(
      { code: 'INVALID_PHONE' },
    )
    expect(student().updateProfile({ state: 'XX' }).value).toMatchObject({
      code: 'INVALID_PROFILE',
    })
  })
})

describe('User.updateProfile, áreas de atuação', () => {
  it('guarda as áreas da lista, sem repetir', () => {
    const user = student().updateProfile({
      specialties: ['wild-and-exotic', 'birds', 'birds'],
    }).value as User

    expect(user.profile.specialties).toEqual(['wild-and-exotic', 'birds'])
  })

  it('recusa área fora da lista e mais de 5 áreas', () => {
    expect(
      student().updateProfile({ specialties: ['astrologia'] }).value,
    ).toMatchObject({ code: 'INVALID_PROFILE' })
    expect(
      student().updateProfile({
        specialties: [
          'surgery',
          'cardiology',
          'dermatology',
          'oncology',
          'neurology',
          'nutrition',
        ],
      }).value,
    ).toMatchObject({ code: 'INVALID_PROFILE' })
  })
})

describe('User.confirmType (primeiro acesso do Google)', () => {
  const googleUser = () =>
    User.restore({
      id: 'user-1',
      name: 'Google User',
      email: 'google@test.com',
      type: 'student',
      crmv: null,
      createdAt: new Date(),
      crmvActivatedAt: null,
      typeConfirmedAt: null,
    })

  it('sem CRMV, segue estudante e fica confirmado', () => {
    const user = googleUser().confirmType(null).value as User
    expect(user.type).toBe('student')
    expect(user.typeConfirmedAt).toBeInstanceOf(Date)
  })

  it('com CRMV, vira profissional', () => {
    const user = googleUser().confirmType(' sp12345 ').value as User
    expect(user.type).toBe('professional')
    expect(user.crmv).toBe('SP12345')
    expect(user.typeConfirmedAt).toBeInstanceOf(Date)
  })

  it('recusa CRMV fora do formato', () => {
    expect(googleUser().confirmType('123').value).toMatchObject({
      code: 'INVALID_CRMV_FORMAT',
    })
  })

  it('acontece uma vez só', () => {
    const user = googleUser().confirmType(null).value as User
    expect(user.confirmType('SP12345').value).toMatchObject({
      code: 'TYPE_ALREADY_CONFIRMED',
    })
  })

  it('com guardian, vira tutor (o CRMV não conta)', () => {
    const user = googleUser().confirmType('SP12345', true).value as User
    expect(user.type).toBe('guardian')
    expect(user.crmv).toBeNull()
    expect(user.typeConfirmedAt).toBeInstanceOf(Date)
  })

  it('o tutor não ativa CRMV', () => {
    const user = googleUser().confirmType(null, true).value as User
    expect(user.activateCrmv('SP12345').value).toMatchObject({
      code: 'WRONG_ACCOUNT_TYPE',
    })
  })

  it('quem se cadastra com senha já nasce confirmado', () => {
    const user = User.create({
      name: 'Ana',
      email: 'ana@test.com',
      type: 'student',
    }).value as User
    expect(user.typeConfirmedAt).toBeInstanceOf(Date)
  })
})
