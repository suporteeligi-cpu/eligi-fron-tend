'use client'
// src/features/agenda/hooks/useBlockPermission.ts
// @eligi:block-perm-fe - espelho de blocks.rules.ts do back (dez/2026).
// Dono e gerente: qualquer profissional. Demais cargos: so o proprio.
// Isto e so conveniencia de tela: quem decide e o servidor (403). Sem usuario
// carregado ainda, libera e deixa o servidor responder.
import { useCallback } from 'react'
import { useAuth } from '@/contexts/AuthContext'

const MANAGE_ANY_ROLES: readonly string[] = ['BUSINESS_OWNER', 'MANAGER']

export function canManageBlockFor(
  role: string | undefined,
  ownProfessionalId: string | null | undefined,
  targetProfessionalId: string,
): boolean {
  if (role === undefined) return true
  if (MANAGE_ANY_ROLES.includes(role)) return true
  return !!ownProfessionalId && ownProfessionalId === targetProfessionalId
}

export function useBlockPermission(): { canFor: (professionalId: string) => boolean } {
  const { user } = useAuth()
  const role = user?.role
  const own = user?.professionalId ?? null
  const canFor = useCallback(
    (professionalId: string) => canManageBlockFor(role, own, professionalId),
    [role, own],
  )
  return { canFor }
}
