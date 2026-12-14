// O vet vê o pet quando tem um acesso ativo a ele (patient_accesses).
// Ver não é editar: quem muda um registro é só o autor dele.
export const accessibleTo = (userId: string) => ({
  accesses: { some: { userId, revokedAt: null } },
})

// O pet vivo que o vet pode ver. Serve para os filtros por paciente.
export const livePatientOf = (userId: string) => ({
  deletedAt: null,
  ...accessibleTo(userId),
})

// O atendimento vivo de um pet que o vet pode ver, de qualquer autor
export const liveVisitOf = (userId: string) => ({
  deletedAt: null,
  patient: livePatientOf(userId),
})
