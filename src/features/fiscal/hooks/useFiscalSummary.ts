'use client'

import { useEffect, useState } from 'react'
import api from '@/shared/lib/apiClient'
import type { FiscalSummary } from '../types'
import { apiErrorMessage } from '../utils'

interface State {
  key: string
  summary: FiscalSummary | null
  error: string | null
}

/**
 * Resumo do ano da central. Guardado com a chave do pedido (ano + recarga):
 * trocar de ano nunca mostra o ano anterior. `year` vem de quem chama —
 * ler o relógio aqui no render quebrava a regra de pureza do React Compiler.
 */
export function useFiscalSummary(year: number, refreshKey = 0) {
  const key = `${year}|${refreshKey}`
  const [state, setState] = useState<State>({ key: '', summary: null, error: null })

  useEffect(() => {
    let alive = true
    async function run() {
      try {
        const res = await api.get<FiscalSummary>('/fiscal/summary', { params: { year } })
        if (alive) setState({ key, summary: res.data, error: null })
      } catch (err: unknown) {
        if (alive) setState({ key, summary: null, error: apiErrorMessage(err) })
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [key, year])

  const ready = state.key === key
  return {
    summary: ready ? state.summary : null,
    error: ready ? state.error : null,
    loading: !ready,
  }
}
