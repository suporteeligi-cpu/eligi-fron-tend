// src/features/reports/hooks/useReportData.ts
// @eligi:rpt-paineldata - busca um painel mensal (GET /reports/<painel>?period=YYYY-MM).
// O resultado fica guardado com a chave do pedido: trocar de mes mostra "carregando",
// nunca os numeros do mes anterior; erro vira mensagem para a pessoa + "Tentar de novo".
'use client'

import { useEffect, useState } from 'react'
import api from '@/shared/lib/apiClient'

export interface PanelError { message: string; code: string }

interface Got<T> { key: string; data: T | null; error: PanelError | null }

export function panelErrorOf(err: unknown): PanelError {
  const r = (err as { response?: { status?: number; data?: { message?: unknown; error?: unknown; code?: unknown } } })?.response
  if (!r) return { message: 'Sem conexão com o servidor. Confira a internet e tente de novo.', code: 'NETWORK' }
  const msg = r.data?.message ?? r.data?.error
  const code = typeof r.data?.code === 'string' ? r.data.code : 'REPORT_FAILED'
  // 5xx nunca mostra o texto do servidor (pode ser tecnico)
  const safe = typeof msg === 'string' && msg && (r.status ?? 500) < 500
  return { message: safe ? (msg as string) : 'Não foi possível carregar este relatório.', code }
}

export function useReportData<T>(path: string, period: string) {
  const [nonce, setNonce] = useState(0)
  const key = `${path}|${period}|${nonce}`
  const [got, setGot] = useState<Got<T>>({ key: '', data: null, error: null })

  useEffect(() => {
    let alive = true
    const [p, m] = key.split('|')
    api
      .get<T>(p, { params: { period: m }, timeout: 30000 })
      .then((res) => { if (alive) setGot({ key, data: res.data, error: null }) })
      .catch((err: unknown) => { if (alive) setGot({ key, data: null, error: panelErrorOf(err) }) })
    return () => { alive = false }
  }, [key])

  const done = got.key === key
  return {
    data: done ? got.data : null,
    loading: !done,
    error: done ? got.error : null,
    retry: () => setNonce((n) => n + 1),
  }
}
