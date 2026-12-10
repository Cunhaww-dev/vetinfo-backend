import { randomUUID } from 'node:crypto'
import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import { Phone } from '../../guardians/domain/phone.ts'
import { CrmvRequiredForProfessional } from './errors/crmv-required-for-professional.ts'
import { CrmvAlreadyActivated } from './errors/crmv-already-activated.ts'
import { TypeAlreadyConfirmed } from './errors/type-already-confirmed.ts'
import { InvalidCrmvFormat } from './errors/invalid-crmv-format.ts'
import { InvalidProfile } from './errors/invalid-profile.ts'
import { WrongAccountType } from '../../../shared/errors/wrong-account-type.ts'
import { MAX_SPECIALTIES, SPECIALTIES, type Specialty } from './specialties.ts'

// guardian = tutor: vê os próprios pets e decide quais vets têm acesso
export type UserType = 'professional' | 'student' | 'guardian'

type CreateUserInput = {
  name: string
  email: string
  type: UserType
  crmv?: string | null
}

// O perfil que o próprio vet edita. null = não preenchido.
export type UserProfile = {
  phone: string | null
  clinic: string | null
  city: string | null
  state: string | null
  specialties: Specialty[]
  bio: string | null
}

// undefined = não mexer. null ou "" = apagar.
export type UpdateProfileInput = {
  name?: string
  phone?: string | null
  clinic?: string | null
  city?: string | null
  state?: string | null
  // A lista inteira: o que vier substitui a anterior. [] apaga.
  specialties?: string[]
  bio?: string | null
}

type UserProps = {
  id: string
  name: string
  email: string
  type: UserType
  crmv: string | null
  createdAt: Date
  crmvActivatedAt: Date | null
  profile: UserProfile
  photoKey: string | null
  // null = conta do Google que ainda não escolheu o tipo no primeiro acesso
  typeConfirmedAt: Date | null
}

// O perfil, a foto e a confirmação do tipo são opcionais aqui: quem não sabe deles (o cadastro) não precisa passar
type RestoreUserProps = Omit<
  UserProps,
  'profile' | 'photoKey' | 'typeConfirmedAt'
> & {
  profile?: UserProfile
  photoKey?: string | null
  typeConfirmedAt?: Date | null
}

const EMPTY_PROFILE: UserProfile = {
  phone: null,
  clinic: null,
  city: null,
  state: null,
  specialties: [],
  bio: null,
}

// UF + 1 a 6 números (Resolução CFMV 1.475/2022). O "S" no fim é a inscrição secundária,
// em outro estado. O zootecnista ("/Z") não entra: ele não é médico-veterinário.
const UFS =
  'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO'
const CRMV_FORMAT = new RegExp(`^(${UFS})\\d{1,6}S?$`)
const STATE_FORMAT = new RegExp(`^(${UFS})$`)

// "  " vira null: campo em branco é campo apagado
const clean = (value: string | null | undefined) =>
  value === undefined ? undefined : value?.trim() || null

export class User {
  readonly id: string
  readonly name: string
  readonly email: string
  readonly type: UserType
  readonly crmv: string | null
  readonly createdAt: Date
  readonly crmvActivatedAt: Date | null
  readonly profile: UserProfile
  readonly photoKey: string | null
  readonly typeConfirmedAt: Date | null

  private constructor(props: UserProps) {
    this.id = props.id
    this.name = props.name
    this.email = props.email
    this.type = props.type
    this.crmv = props.crmv
    this.createdAt = props.createdAt
    this.crmvActivatedAt = props.crmvActivatedAt
    this.profile = props.profile
    this.photoKey = props.photoKey
    this.typeConfirmedAt = props.typeConfirmedAt
  }

  private get props(): UserProps {
    return { ...this }
  }

  // O create é pra criar um usuário. E o restore pega esse usuário do banco monta o JSON em domínio e utiliza na aplicação. Eles são statics pq o constructor é private, assim só quem esta dentro da classe consegue chamar o new User.
  static create(input: CreateUserInput): Either<DomainError, User> {
    const crmv = input.crmv?.trim().toUpperCase() ?? null

    if (input.type === 'professional') {
      if (!crmv) return left(new CrmvRequiredForProfessional())
      if (!CRMV_FORMAT.test(crmv)) return left(new InvalidCrmvFormat(crmv))
    }

    const now = new Date()

    return right(
      new User({
        id: randomUUID(),
        name: input.name,
        email: input.email.trim().toLowerCase(),
        type: input.type,
        crmv: input.type === 'professional' ? crmv : null,
        createdAt: now,
        crmvActivatedAt: input.type === 'professional' ? now : null,
        profile: EMPTY_PROFILE,
        photoKey: null,
        typeConfirmedAt: now, // quem se cadastra com senha escolhe o tipo no form
      }),
    )
  }

  // Primeiro acesso da conta criada pelo Google: ela nasce estudante.
  // Com o CRMV, vira profissional (mesma validação do activateCrmv). Sem ele, segue estudante.
  // Com guardian, vira tutor (o CRMV não conta).
  confirmType(
    crmv: string | null,
    guardian = false,
  ): Either<DomainError, User> {
    if (this.typeConfirmedAt) return left(new TypeAlreadyConfirmed())

    const now = new Date()
    if (guardian)
      return right(
        new User({ ...this.props, type: 'guardian', typeConfirmedAt: now }),
      )
    if (!crmv) return right(new User({ ...this.props, typeConfirmedAt: now }))

    const activated = this.activateCrmv(crmv)
    if (activated.isLeft()) return left(activated.value)
    return right(new User({ ...activated.value.props, typeConfirmedAt: now }))
  }

  activateCrmv(crmv: string): Either<DomainError, User> {
    if (this.type === 'professional') return left(new CrmvAlreadyActivated())
    // Só o estudante vira profissional. A conta de tutor não tem CRMV.
    if (this.type === 'guardian') return left(new WrongAccountType())

    const normalized = crmv.trim().toUpperCase()
    if (!CRMV_FORMAT.test(normalized))
      return left(new InvalidCrmvFormat(normalized))

    return right(
      new User({
        ...this.props,
        type: 'professional',
        crmv: normalized,
        crmvActivatedAt: new Date(),
      }),
    )
  }

  // O vet edita o nome e o perfil. O e-mail, o tipo e o CRMV não mudam por aqui:
  // o CRMV validado não muda mais, e o estudante vira profissional pelo activateCrmv.
  updateProfile(input: UpdateProfileInput): Either<DomainError, User> {
    const name = input.name === undefined ? this.name : input.name.trim()
    if (name.length < 3) return left(new InvalidProfile('name'))

    const changes = {
      phone: clean(input.phone),
      clinic: clean(input.clinic),
      city: clean(input.city),
      state: clean(input.state)?.toUpperCase(),
      bio: clean(input.bio),
    }

    let phone = this.profile.phone
    if (changes.phone !== undefined) {
      if (changes.phone === null) phone = null
      else {
        const result = Phone.create(changes.phone)
        if (result.isLeft()) return left(result.value)
        phone = result.value.value
      }
    }

    if (changes.state && !STATE_FORMAT.test(changes.state))
      return left(new InvalidProfile('state'))

    let specialties = this.profile.specialties
    if (input.specialties !== undefined) {
      const unique = [...new Set(input.specialties)]
      if (
        unique.length > MAX_SPECIALTIES ||
        unique.some((item) => !SPECIALTIES.includes(item as Specialty))
      )
        return left(new InvalidProfile('specialties'))
      specialties = unique as Specialty[]
    }

    const keep = <
      K extends Exclude<keyof UserProfile, 'specialties' | 'phone'>,
    >(
      key: K,
    ) => (changes[key] === undefined ? this.profile[key] : changes[key])

    return right(
      new User({
        ...this.props,
        name,
        profile: {
          phone,
          clinic: keep('clinic'),
          city: keep('city'),
          state: keep('state'),
          specialties,
          bio: keep('bio'),
        },
      }),
    )
  }

  // Trocar ou tirar a foto (null) devolve um User novo
  changePhoto(photoKey: string | null): User {
    return new User({ ...this.props, photoKey })
  }

  static restore(props: RestoreUserProps): User {
    return new User({
      ...props,
      profile: props.profile ?? EMPTY_PROFILE,
      photoKey: props.photoKey ?? null,
      typeConfirmedAt: props.typeConfirmedAt ?? null,
    })
  }
}
