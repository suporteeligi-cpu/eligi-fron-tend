'use client'
// @eligi:fis-search-hook — lista paginada da central (GET /fiscal/emissions/search).
// O resultado é guardado com a chave do pedido: trocar mês, filtro ou busca
// nunca mostra a lista do pedido anterior. Enquanto há nota na fila, refaz
// a primeira página a cada 6 s.

import { useCallback, useEffect, useState } from 'react'
import api from '@/shared/lib/apiClient'
import type { EmissionFilter, EmissionSearchResult, NfseEmission } from '../types'
import { apiErrorMessage } from '../utils'

const POLL_MS = 6000

const EMPTY_COUNTS: Record<EmissionFilter, number> = {
  all: 0,
  authorized: 0,
  rejected: 0,
  pending: 0,
  substituted: 0,
}

interface State {
  key: string
  items: NfseEmission[]
  nextCursor: string | null
  counts: Record<EmissionFilter, number>
  valid: { total: number; count: number }
  error: string | null
  loadingMore: boolean
}

function empty(key: string): State {
  return { key, items: [], nextCursor: null, counts: EMPTY_COUNTS, valid: { total: 0, count: 0 }, error: null, loadingMore: false }
}

const isBusy = (e: NfseEmission) => e.status === 'PENDING' || e.status === 'PROCESSING'

export function useEmissionSearch(month: string, filter: EmissionFilter, q: string, refreshKey = 0) {
  const key = `${month}|${filter}|${q}|${refreshKey}`
  const [state, setState] = useState<State>(() => empty(''))
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | null = null

    async function run() {
      try {
        const res = await api.get<EmissionSearchResult>('/fiscal/emissions/search', {
          params: { month, filter, q: q || undefined },
        })
        if (!alive) return
        setState({ ...empty(key), ...res.data, key })
        if (res.data.items.some(isBusy)) timer = setTimeout(() => setTick((t) => t + 1), POLL_MS)
      } catch (err: unknown) {
        if (alive) setState({ ...empty(key), error: apiErrorMessage(err) })
      }
    }

    void run()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [key, month, filter, q, tick])

  const refetch = useCallback(() => setTick((t) => t + 1), [])

  const loadMore = useCallback(() => {
    if (state.key !== key || !state.nextCursor || state.loadingMore) return
    const cursor = state.nextCursor
    setState((s) => ({ ...s, loadingMore: true }))
    api
      .get<EmissionSearchResult>('/fiscal/emissions/search', {
        params: { month, filter, q: q || undefined, cursor },
      })
      .then((res) => {
        setState((s) =>
          s.key !== key
            ? s
            : { ...s, items: [...s.items, ...res.data.items], nextCursor: res.data.nextCursor, loadingMore: false },
        )
      })
      .catch((err: unknown) => {
        setState((s) => (s.key !== key ? s : { ...s, loadingMore: false, error: apiErrorMessage(err) }))
      })
  }, [state.key, state.nextCursor, state.loadingMore, key, month, filter, q])

  const ready = state.key === key
  return {
    loading: !ready,
    items: ready ? state.items : [],
    nextCursor: ready ? state.nextCursor : null,
    counts: ready ? state.counts : EMPTY_COUNTS,
    valid: ready ? state.valid : { total: 0, count: 0 },
    error: ready ? state.error : null,
    loadingMore: ready && state.loadingMore,
    refetch,
    loadMore,
  }
}

/** Todos os ids de uma situação no mês (até 100), para ações em lote. */
export async function fetchAllIds(month: string, filter: EmissionFilter, max = 100): Promise<string[]> {
  const ids: string[] = []
  let cursor: string | undefined
  for (;;) {
    const res = await api.get<EmissionSearchResult>('/fiscal/emissions/search', {
      params: { month, filter, cursor },
    })
    ids.push(...res.data.items.map((e) => e.id))
    if (!res.data.nextCursor || ids.length >= max) break
    cursor = res.data.nextCursor
  }
  return ids.slice(0, max)
}
