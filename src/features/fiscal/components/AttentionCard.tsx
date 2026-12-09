'use client'
// @eligi:fis-attention — "Precisa de você" (direção B): as notas recusadas do
// mês com um botão que reemite todas. Sem recusada, vira um aviso verde.

import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import api from '@/shared/lib/apiClient'
import { fetchAllIds, useEmissionSearch } from '../hooks/useEmissionSearch'
import type { BulkReemitResult } from '../types'
import { apiErrorMessage } from '../utils'
import { btnGood, fill, font, pill } from '../ui'
import FisConfirm from './FisConfirm'

interface Props {
  month: string
  refreshKey: number
  onReemitted: () => void
}

export default function AttentionCard({ month, refreshKey, onReemitted }: Props) {
  const { counts, loading, error } = useEmissionSearch(month, 'rejected', '', refreshKey)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const n = counts.rejected

  const reemitAll = () => {
    setBusy(true)
    setMsg(null)
    fetchAllIds(month, 'rejected')
      .then((ids) => api.post<BulkReemitResult>('/fiscal/emissions/bulk/reemit', { ids }))
      .then((res) => {
        const r = res.data
        setConfirm(false)
        setMsg({
          ok: r.failed.length === 0,
          text:
            r.failed.length === 0
              ? `${r.requeued} ${r.requeued === 1 ? 'nota voltou' : 'notas voltaram'} para a fila.`
              : `${r.requeued} na fila; ${r.failed.length} não foram: ${r.failed[0].error}`,
        })
        onReemitted()
      })
      .catch((err: unknown) => {
        setConfirm(false)
        setMsg({ ok: false, text: apiErrorMessage(err) })
      })
      .finally(() => setBusy(false))
  }

  if (loading || error) {
    return (
      <section style={{ background: '#fff', border: `1px solid ${fill.line}`, borderRadius: 20, padding: '18px 20px', minHeight: 120 }}>
        <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 16 }}>Precisa de você</div>
        <div style={{ fontSize: 13, color: '#6b6b73', marginTop: 8 }}>{error ? 'Não foi possível conferir agora.' : 'Conferindo…'}</div>
      </section>
    )
  }

  if (n === 0) {
    return (
      <section style={{ background: '#fff', border: `1px solid ${fill.line}`, borderRadius: 20, padding: '18px 20px', display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <CircleCheck size={22} color="#15803d" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 16 }}>Tudo em dia</div>
          <div style={{ fontSize: 13.5, color: '#4b4b52', marginTop: 4, lineHeight: 1.45 }}>
            {msg?.text ?? 'Nenhuma nota recusada neste mês.'}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section style={{ background: '#fff', border: '1px solid #fecaca', borderRadius: 20, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: font.display, fontWeight: 700, fontSize: 16 }}>Precisa de você</span>
        <span style={{ ...pill.bad, fontSize: 12, fontWeight: 700, padding: '3px 9px', borderRadius: 999, fontVariantNumeric: 'tabular-nums' }}>{n}</span>
      </div>
      <div style={{ fontSize: 13.5, color: '#4b4b52', lineHeight: 1.45 }}>
        {n === 1 ? '1 nota foi recusada' : `${n} notas foram recusadas`} pela Receita neste mês. Reemitir envia de novo com os dados da venda.
      </div>
      <button style={{ ...btnGood, minHeight: 46 }} disabled={busy} onClick={() => setConfirm(true)}>
        {busy ? 'Reemitindo…' : n === 1 ? 'Reemitir a nota' : `Reemitir as ${n} notas`}
      </button>
      {msg && (
        <div role="status" style={{ fontSize: 13, color: msg.ok ? pill.ok.color : pill.bad.color }}>
          {msg.text}
        </div>
      )}
      <FisConfirm
        open={confirm}
        tone="good"
        busy={busy}
        title={n === 1 ? 'Reemitir a nota recusada?' : `Reemitir as ${n} notas recusadas?`}
        confirmLabel="Reemitir"
        onConfirm={reemitAll}
        onCancel={() => setConfirm(false)}
      >
        Cada nota vai de novo para a Receita com os dados atuais da venda. Leva alguns segundos.
      </FisConfirm>
    </section>
  )
}
