// As áreas de atuação que o vet pode escolher no perfil. Lista fechada:
// mais para frente, o tutor vai buscar vets por área (ex.: "Silvestres").
// O valor salvo é o slug. O nome em português fica no front.
export const SPECIALTIES = [
  'small-animals',
  'large-animals',
  'equines',
  'wild-and-exotic',
  'birds',
  'felines',
  'surgery',
  'anesthesiology',
  'emergency-and-intensive-care',
  'dermatology',
  'cardiology',
  'ophthalmology',
  'dentistry',
  'orthopedics',
  'oncology',
  'neurology',
  'endocrinology',
  'nephrology-and-urology',
  'diagnostic-imaging',
  'clinical-pathology',
  'reproduction',
  'nutrition',
  'behavior',
  'physiotherapy',
  'acupuncture',
] as const

export type Specialty = (typeof SPECIALTIES)[number]

// Um perfil com áreas demais não diz nada para quem busca
export const MAX_SPECIALTIES = 5
