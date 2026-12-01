// src/features/onboarding/onboarding.api.ts
// @eligi:onb-api — chamadas do onboarding curto (dez/2026).
import api from '@/shared/lib/apiClient'
import type { Segment } from './segments'

export interface ExpressBody {
  segment: Segment
  displayName: string
  journeyType: 'BUSINESS' | 'SOLO'
  termsAccepted: true
}

/** Cria o negocio pronto (horario, servicos do segmento, profissional, aceite). */
export async function expressOnboarding(body: ExpressBody): Promise<void> {
  await api.post('/onboarding/express', body)
}

export interface SlugPreview {
  slug: string
  /** true quando o nome ja estava em uso e o link ganhou sufixo. */
  adjusted: boolean
}

export async function fetchSlugPreview(name: string, signal?: AbortSignal): Promise<SlugPreview> {
  const res = await api.get<SlugPreview>('/onboarding/slug-preview', { params: { name }, signal })
  return res.data
}

/** Endereco publico do link de agendamento. */
export const PUBLIC_HOST = 'app.eligi.com.br'
