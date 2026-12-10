import { randomUUID } from 'node:crypto'
import { type Either, left, right } from '../../../shared/either/either.ts'
import type { DomainError } from '../../../shared/errors/domain-error.ts'
import type { BodyConditionScale } from '../../catalog/domain/body-condition-scale.ts'
import { InvalidBirthDate } from './errors/invalid-birth-date.ts'

export type PatientSex = 'male' | 'female'

// A raça com a espécie, como o catálogo guarda. Os nomes vão para a tela.
export type PatientBreed = {
  id: string
  name: string
  species: { id: string; name: string; bodyConditionScale: BodyConditionScale }
}

type CreatePatientInput = {
  userId: string
  guardianId?: string | null | undefined
  breed: PatientBreed
  name: string
  sex: PatientSex
  neutered?: boolean | undefined
  coatColor?: string | null | undefined
  birthDate: Date
  microchip?: string | null | undefined
  // O pet que o tutor cadastra já nasce dele
  ownerId?: string | null | undefined
}

// undefined = não mexer no campo. null = apagar o campo (o nascimento não pode ser apagado).
export type UpdatePatientInput = {
  guardianId?: string | null | undefined
  breed?: PatientBreed | undefined
  name?: string | undefined
  sex?: PatientSex | undefined
  neutered?: boolean | undefined
  coatColor?: string | null | undefined
  birthDate?: Date | undefined
  microchip?: string | null | undefined
}

type RestorePatientProps = {
  id: string
  userId: string
  guardianId: string | null
  breed: PatientBreed
  name: string
  sex: PatientSex
  neutered: boolean
  coatColor: string | null
  birthDate: Date
  microchip: string | null
  photoKey: string | null
  createdAt: Date
  ownerId?: string | null
}

function isInTheFuture(date: Date | null): boolean {
  return date !== null && date.getTime() > Date.now()
}

// A espécie não mora aqui. Ela vem pela raça, como o DER manda.
export class Patient {
  private constructor(
    readonly id: string,
    readonly userId: string, // o usuário dono do registro (escopo)
    readonly guardianId: string | null, // null = paciente sem tutor (ONG, resgate)
    readonly breed: PatientBreed,
    readonly name: string,
    readonly sex: PatientSex,
    readonly neutered: boolean,
    readonly coatColor: string | null,
    readonly birthDate: Date,
    readonly microchip: string | null,
    readonly createdAt: Date,
    readonly photoKey: string | null, // onde a foto está no storage. null = sem foto
    // A conta do tutor dono do pet. null = o tutor ainda não tem conta.
    readonly ownerId: string | null = null,
  ) {}

  static create(input: CreatePatientInput): Either<DomainError, Patient> {
    const { birthDate } = input
    if (isInTheFuture(birthDate)) return left(new InvalidBirthDate())

    return right(
      new Patient(
        randomUUID(),
        input.userId,
        input.guardianId ?? null,
        input.breed,
        input.name.trim(),
        input.sex,
        input.neutered ?? false,
        input.coatColor?.trim() || null,
        birthDate,
        input.microchip?.trim() || null,
        new Date(),
        null,
        input.ownerId ?? null,
      ),
    )
  }

  update(changes: UpdatePatientInput): Either<DomainError, Patient> {
    const birthDate = changes.birthDate ?? this.birthDate
    if (isInTheFuture(birthDate)) return left(new InvalidBirthDate())

    return right(
      new Patient(
        this.id,
        this.userId,
        changes.guardianId === undefined ? this.guardianId : changes.guardianId,
        changes.breed ?? this.breed,
        changes.name?.trim() ?? this.name,
        changes.sex ?? this.sex,
        changes.neutered ?? this.neutered,
        changes.coatColor === undefined
          ? this.coatColor
          : changes.coatColor?.trim() || null,
        birthDate,
        changes.microchip === undefined
          ? this.microchip
          : changes.microchip?.trim() || null,
        this.createdAt,
        this.photoKey,
        this.ownerId,
      ),
    )
  }

  static restore(props: RestorePatientProps): Patient {
    return new Patient(
      props.id,
      props.userId,
      props.guardianId,
      props.breed,
      props.name,
      props.sex,
      props.neutered,
      props.coatColor,
      props.birthDate,
      props.microchip,
      props.createdAt,
      props.photoKey,
      props.ownerId ?? null,
    )
  }

  // A foto é atributo do cadastro, e não anexo clínico (DER, regra 4.2)
  changePhoto(photoKey: string | null): Patient {
    return Patient.restore({ ...this, photoKey })
  }
}
