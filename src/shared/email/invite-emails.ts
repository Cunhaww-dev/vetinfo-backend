import { escapeHtml, layout } from './auth-emails.ts'
import type { Email } from './email-sender.ts'

// O vet convida o tutor para ser o dono do pet
export function ownerInviteEmail(input: {
  to: string
  guardianName: string
  petName: string
  vetName: string
  link: string
}): Email {
  const pet = escapeHtml(input.petName)
  const vet = escapeHtml(input.vetName)
  return {
    to: input.to,
    subject: `${input.vetName} convidou você para acompanhar ${input.petName} no VetInfo`,
    ...layout({
      name: input.guardianName,
      title: `Acompanhe ${input.petName} no VetInfo`,
      intro: `${vet} cadastrou ${pet} no VetInfo e convidou você para ser o tutor dele. Com a conta de tutor, que é grátis, você vê os atendimentos, os remédios e as vacinas, e escolhe quais veterinários podem ver o histórico.`,
      button: 'Ver o convite',
      link: input.link,
      outro:
        'Entre com este mesmo e-mail. O convite vale 7 dias. Se você não conhece este veterinário, ignore este e-mail.',
    }),
  }
}

// O vet pede para ver os pets do tutor
export function accessRequestEmail(input: {
  to: string
  vetName: string
  link: string
}): Email {
  const vet = escapeHtml(input.vetName)
  return {
    to: input.to,
    subject: `${input.vetName} pediu para ver o histórico dos seus pets no VetInfo`,
    ...layout({
      name: '',
      title: 'Pedido de acesso',
      intro: `${vet} pediu para ver o histórico dos seus pets no VetInfo. Você escolhe quais pets libera, ou recusa o pedido.`,
      button: 'Ver o pedido',
      link: input.link,
      outro:
        'Entre ou crie a sua conta de tutor com este mesmo e-mail. Se você não conhece este veterinário, ignore este e-mail.',
    }),
  }
}
