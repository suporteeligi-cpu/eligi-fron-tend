// src/features/reports/summary/useSummary.ts
// @eligi:rptf-hook - GET /reports/summary. O resultado fica guardado com a chave do
// pedido: resposta de um periodo antigo nunca aparece em outro, e nada de setState
// sincrono no efeito (React Compiler).
'use client'

import { useEffect, useState } from 'react'
import api from '@/shared/lib/apiClient'
import type { SummaryData } from './types'

interface Got { key: string; data: SummaryData | null; error: { message: string; code: string } | null }

function errorOf(err: unknown): { message: string; code: string } {
  const r = (err as { response?: { data?: { message?: unknown; error?: unknown; code?: unknown } } })?.response
  const msg = r?.data?.message ?? r?.data?.error
  const code = typeof r?.data?.code === 'string' ? r.data.code : r ? 'REPORT_FAILED' : 'NETWORK'
  if (!r) return { message: 'Sem conexão com o servidor. Confira a internet e tente de novo.', code }
  return { message: typeof msg === 'string' && msg ? msg : 'Não foi possível carregar o relatório.', code }
}

export function useSummary(query: Record<string, string>, nonce: number) {
  const key = JSON.stringify(query) + '#' + nonce
  const [got, setGot] = useState<Got>({ key: '', data: null, error: null })
  // ultimo dado bom: a tela mantem os numeros antigos enquanto o novo periodo carrega
  const [last, setLast] = useState<SummaryData | null>(null)

  useEffect(() => {
    let alive = true
    const params = JSON.parse(key.slice(0, key.lastIndexOf('#'))) as Record<string, string>
    api
      .get<SummaryData>('/reports/summary', { params, timeout: 30000 })
      .then((res) => {
        if (!alive) return
        setGot({ key, data: res.data, error: null })
        setLast(res.data)
      })
      .catch((err: unknown) => {
        if (alive) setGot({ key, data: null, error: errorOf(err) })
      })
    return () => { alive = false }
  }, [key])

  const done = got.key === key
  return {
    data: done ? got.data : null,
    stale: done ? null : last,
    loading: !done,
    error: done ? got.error : null,
  }
}
