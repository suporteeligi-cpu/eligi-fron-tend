'use client'
// @eligi:fis-notes-list — lista de notas da central (direção B com a lista da A).
// Paginada no servidor, filtros com contagem, busca e seleção em massa:
// reemitir recusadas, XML e comprovantes em .zip e planilha da seleção.

import { useEffect, useMemo, useRef, useState } from 'react'
import { MoreHorizontal, Search, X } from 'lucide-react'
import api from '@/shared/lib/apiClient'
import { useEmissionSearch } from '../hooks/useEmissionSearch'
import type { BulkReemitResult, EmissionFilter, NfseEmission, NfseStatus } from '../types'
import { apiErrorMessage } from '../utils'
import { downloadFile, postBlob, saveBlob } from '../download'
import { brl, btnLight, fill, kicker, pill } from '../ui'
import ReceiptPreviewModal from './ReceiptPreviewModal'
import SubstituirModal from './SubstituirModal'
import FisConfirm from './FisConfirm'

const RECEIPTS_MAX = 30
const BULK_MAX = 100

const FILTERS: { id: EmissionFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'rejected', label: 'Recusadas' },
  { id: 'authorized', label: 'Autorizadas' },
  { id: 'pending', label: 'Na fila' },
  { id: 'substituted', label: 'Substituídas' },
]

type Tone = keyof typeof pill
function statusOf(e: NfseEmission): { label: string; tone: Tone } {
  if (e.substituidaPorId) return { label: 'Substituída', tone: 'off' }
  const map: Record<NfseStatus, { label: string; tone: Tone }> = {
    AUTHORIZED: { label: 'Autorizada', tone: 'ok' },
    REJECTED: { label: 'Recusada', tone: 'bad' },
    PENDING: { label: 'Na fila', tone: 'warn' },
    PROCESSING: { label: 'Enviando', tone: 'warn' },
    CANCELED: { label: 'Cancelada', tone: 'off' },
  }
  return map[e.status]
}

/** Motivo da recusa em palavras do dono (o código vai junto no título). */
function reasonOf(e: NfseEmission): string {
  const msg = e.errorMessage ?? ''
  if (/E0008/.test(msg)) return 'A Receita recusou o horário de envio · pode reemitir'
  if (/E999/.test(msg)) return 'Falha no sistema da Receita · pode reemitir'
  return msg || 'Recusada pela Receita'
}

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

/** Célula de planilha: sem quebra de coluna e sem fórmula escondida. */
function csvCell(v: string): string {
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

function buildCsv(rows: NfseEmission[]): Blob {
  const head = ['Numero', 'Data', 'Cliente', 'CPF', 'Servico', 'Valor', 'Situacao']
  const lines = rows.map((e) =>
    [
      e.nfseNumber ?? '',
      fmtWhen(e.createdAt),
      e.tomadorNome ?? 'Consumidor não identificado',
      e.tomadorCpf ?? '',
      e.discriminacao,
      e.valorServicos.toFixed(2).replace('.', ','),
      statusOf(e).label,
    ]
      .map(csvCell)
      .join(';'),
  )
  return new Blob(['﻿' + [head.join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
}

interface Props {
  month: string
  refreshKey: number
  onChanged: () => void
}

export default function NotesList({ month, refreshKey, onChanged }: Props) {
  const [filter, setFilter] = useState<EmissionFilter>('all')
  const [qInput, setQInput] = useState('')
  const [q, setQ] = useState('')
  const list = useEmissionSearch(month, filter, q, refreshKey)
  const listKey = `${month}|${filter}|${q}|${refreshKey}`

  const [sel, setSel] = useState<{ key: string; rows: Map<string, NfseEmission> }>(() => ({ key: '', rows: new Map() }))
  const selected = useMemo(
    () => (sel.key === listKey ? sel.rows : new Map<string, NfseEmission>()),
    [sel, listKey],
  )

  const [menu, setMenu] = useState<string | null>(null)
  const [preview, setPreview] = useState<NfseEmission | null>(null)
  const [substituir, setSubstituir] = useState<NfseEmission | null>(null)
  const [confirmReemit, setConfirmReemit] = useState<string[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  // busca: espera a pessoa parar de digitar
  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 350)
    return () => clearTimeout(t)
  }, [qInput])

  // menu da nota: fecha com clique fora ou Esc
  useEffect(() => {
    if (!menu) return
    const close = (ev: MouseEvent) => {
      if (!wrapRef.current?.contains(ev.target as Node)) setMenu(null)
    }
    const esc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenu(null)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [menu])

  const toggle = (e: NfseEmission) => {
    const rows = new Map(selected)
    if (rows.has(e.id)) rows.delete(e.id)
    else if (rows.size < BULK_MAX) rows.set(e.id, e)
    setSel({ key: listKey, rows })
  }
  const allLoadedSelected = list.items.length > 0 && list.items.every((e) => selected.has(e.id))
  const toggleAll = () => {
    if (allLoadedSelected) {
      setSel({ key: listKey, rows: new Map() })
      return
    }
    const rows = new Map(selected)
    for (const e of list.items) if (rows.size < BULK_MAX) rows.set(e.id, e)
    setSel({ key: listKey, rows })
  }
  const clearSel = () => setSel({ key: listKey, rows: new Map() })

  const picked = useMemo(() => [...selected.values()], [selected])
  const rejectedIds = picked.filter((e) => e.status === 'REJECTED').map((e) => e.id)
  const authorized = picked.filter((e) => e.status === 'AUTHORIZED')
  const pickedTotal = picked.reduce((s, e) => s + e.valorServicos, 0)

  const run = (label: string, job: () => Promise<string>) => {
    if (busy) return
    setBusy(label)
    setNotice(null)
    job()
      .then((text) => setNotice({ ok: true, text }))
      .catch((err: unknown) => setNotice({ ok: false, text: apiErrorMessage(err) }))
      .finally(() => setBusy(null))
  }

  const doReemit = (ids: string[]) => {
    setConfirmReemit(null)
    run('reemit', async () => {
      const res = await api.post<BulkReemitResult>('/fiscal/emissions/bulk/reemit', { ids })
      const r = res.data
      clearSel()
      onChanged()
      const extra = r.failed.length ? ` ${r.failed.length} não foram: ${r.failed[0].error}` : ''
      return r.requeued === 1
        ? `1 nota voltou para a fila. A Receita responde em segundos.${extra}`
        : `${r.requeued} notas voltaram para a fila. A Receita responde em segundos.${extra}`
    })
  }

  const doXml = () =>
    run('xml', async () => {
      const blob = await postBlob('/fiscal/emissions/bulk/xml', { ids: authorized.map((e) => e.id) })
      saveBlob(blob, `NFSe-XML-${authorized.length}-notas.zip`)
      return `${authorized.length} XML baixados.`
    })

  const doReceipts = () =>
    run('receipts', async () => {
      const blob = await postBlob('/fiscal/emissions/bulk/receipts', { ids: authorized.map((e) => e.id) })
      saveBlob(blob, `Comprovantes-NFSe-${authorized.length}-notas.zip`)
      return `${authorized.length} comprovantes baixados.`
    })

  const doCsv = () => {
    saveBlob(buildCsv(picked), `Notas-${month}.csv`)
    setNotice({ ok: true, text: 'Planilha baixada.' })
  }

  const baixarXml = (e: NfseEmission) => {
    setMenu(null)
    run('xml-one', async () => {
      await downloadFile(`/fiscal/emissions/${e.id}/xml`, `NFSe-${e.nfseNumber ?? e.id}.xml`)
      return 'XML baixado.'
    })
  }

  return (
    <div ref={wrapRef} className="nl">
      <style>{`
.nl{background:#fff;border:1px solid ${fill.line};border-radius:20px;position:relative}
.nl-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;border-bottom:1px solid ${fill.line}}
.nl-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;max-width:100%}
.nl-chips::-webkit-scrollbar{display:none}
.nl-chip{height:38px;padding:0 14px;border-radius:999px;border:1px solid ${fill.lineStrong};background:#fff;color:#111114;font:500 13.5px inherit;font-family:inherit;white-space:nowrap;cursor:pointer}
.nl-chip[aria-pressed="true"]{background:#111114;border-color:#111114;color:#fff;font-weight:600}
.nl-search{display:flex;align-items:center;gap:8px;height:44px;padding:0 12px;border-radius:12px;border:1px solid ${fill.lineStrong};width:260px;max-width:100%;box-sizing:border-box}
.nl-search input{border:none;outline:none;font:16px inherit;font-family:inherit;width:100%;background:transparent;color:#111114}
.nl-search:focus-within{box-shadow:0 0 0 3px rgba(17,17,20,.12)}
.nl-head,.nl-row{display:grid;grid-template-columns:44px minmax(0,2fr) minmax(0,1.5fr) 110px 110px 120px 44px;align-items:center;gap:8px;padding:0 14px}
.nl-head{height:38px;background:#fafafa}
.nl-row{min-height:64px;border-top:1px solid rgba(17,17,20,.05)}
.nl-row[data-on="true"]{background:${fill.selected}}
.nl-check{width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer}
.nl-check input{width:20px;height:20px;accent-color:#111114;cursor:pointer}
.nl-name{font-weight:600;font-size:14.5px;color:#111114;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nl-sub{font-size:12.5px;color:#4b4b52;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.nl-svc{font-size:13px;color:#4b4b52;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nl-date{font-size:13px;color:#4b4b52;font-variant-numeric:tabular-nums}
.nl-val{text-align:right;font-weight:600;font-size:14.5px;font-variant-numeric:tabular-nums;color:#111114}
.nl-pill{justify-self:end;font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;white-space:nowrap}
.nl-more{width:44px;height:44px;border-radius:12px;border:none;background:transparent;color:#4b4b52;display:flex;align-items:center;justify-content:center;cursor:pointer}
.nl-more:hover,.nl-more[aria-expanded="true"]{background:#f1f1f4}
.nl-m{display:none}
.nl-menu{position:absolute;right:8px;top:48px;min-width:230px;background:#fff;border:1px solid ${fill.lineStrong};border-radius:14px;box-shadow:0 14px 36px rgba(17,17,20,.16);padding:6px;z-index:60}
.nl-menu button{display:flex;width:100%;min-height:44px;align-items:center;padding:0 12px;border:none;background:transparent;border-radius:10px;font:500 14px inherit;font-family:inherit;color:#111114;cursor:pointer;text-align:left}
.nl-menu button:hover{background:#f5f5f7}
.nl-bar{position:sticky;bottom:16px;z-index:40;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#111114;color:#fff;border-radius:16px;padding:8px 8px 8px 16px;box-shadow:0 14px 36px rgba(17,17,20,.28);width:max-content;max-width:calc(100% - 24px)}
.nl-bar button{min-height:42px;padding:0 14px;border-radius:10px;border:none;font:600 13.5px inherit;font-family:inherit;cursor:pointer}
.nl-ghost{background:rgba(255,255,255,.1);color:#fff}
.nl-ghost:disabled{color:rgba(255,255,255,.4);cursor:not-allowed}
/* @eligi:fis-bar-acima-menu — abaixo de 1024px a barra de baixo do app cobria a barra de seleção */
@media (max-width:1023px){
  .nl-bar{bottom:calc(var(--bottom-nav-h,64px) + env(safe-area-inset-bottom) + 12px)}
}
@media (max-width:720px){
  .nl-top{padding:14px}
  .nl-search{width:100%}
  .nl-head{display:none}
  .nl-row{grid-template-columns:40px minmax(0,1fr) auto 44px;padding:6px 8px 6px 4px;align-items:start}
  .nl-svc,.nl-date,.nl-st{display:none}
  .nl-val{padding-top:12px}
  .nl-m{display:block}
  .nl-more{margin-top:2px}
  .nl-bar{position:fixed;left:12px;right:12px;bottom:calc(var(--bottom-nav-h,64px) + env(safe-area-inset-bottom) + 10px);width:auto;max-width:none;justify-content:flex-start}
}
`}</style>

      <div className="nl-top">
        <div className="nl-chips" role="group" aria-label="Situação das notas">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className="nl-chip"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              style={
                f.id === 'rejected' && filter !== 'rejected' && list.counts.rejected > 0
                  ? { borderColor: '#fecaca', background: pill.bad.background, color: pill.bad.color, fontWeight: 600 }
                  : undefined
              }
            >
              {f.label} <span style={{ opacity: 0.7, fontVariantNumeric: 'tabular-nums' }}>{list.loading ? '' : list.counts[f.id]}</span>
            </button>
          ))}
        </div>
        <label className="nl-search">
          <Search size={16} color="#6b6b73" aria-hidden="true" />
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Buscar nota</span>
          <input
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            placeholder="Cliente, serviço, nº ou CPF"
            maxLength={60}
            inputMode="search"
            enterKeyHint="search"
          />
          {qInput && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setQInput('')}
              style={{ border: 'none', background: 'transparent', width: 32, height: 32, cursor: 'pointer', color: '#6b6b73' }}
            >
              <X size={15} />
            </button>
          )}
        </label>
      </div>

      <div className="nl-head" style={{ ...kicker, fontSize: 10.5 }}>
        <label className="nl-check">
          <input type="checkbox" aria-label="Selecionar as notas carregadas" checked={allLoadedSelected} onChange={toggleAll} disabled={list.items.length === 0} />
        </label>
        <span>Cliente</span>
        <span>Serviço</span>
        <span>Data</span>
        <span style={{ textAlign: 'right' }}>Valor</span>
        <span style={{ textAlign: 'right' }}>Situação</span>
        <span />
      </div>

      {list.loading && (
        <div aria-busy="true" style={{ padding: '8px 14px 14px' }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} style={{ height: 48, margin: '8px 0', borderRadius: 12, background: '#f3f3f6' }} />
          ))}
        </div>
      )}

      {!list.loading && list.error && (
        <div style={{ padding: '28px 18px', textAlign: 'center' }}>
          <div style={{ fontSize: 14, color: '#111114', fontWeight: 600 }}>Não foi possível carregar as notas.</div>
          <div style={{ fontSize: 13, color: '#4b4b52', marginTop: 4 }}>{list.error}</div>
          <button style={{ ...btnLight, marginTop: 14 }} onClick={list.refetch}>
            Tentar de novo
          </button>
        </div>
      )}

      {!list.loading && !list.error && list.items.length === 0 && (
        <div style={{ padding: '40px 18px', textAlign: 'center' }}>
          <div style={{ fontSize: 14.5, fontWeight: 600, color: '#111114' }}>
            {q ? 'Nenhuma nota encontrada.' : filter === 'rejected' ? 'Nenhuma nota recusada neste mês.' : 'Nenhuma nota neste mês.'}
          </div>
          <div style={{ fontSize: 13, color: '#4b4b52', marginTop: 4 }}>
            {q || filter !== 'all'
              ? 'Tente outro filtro ou outra busca.'
              : 'As notas aparecem aqui quando uma venda com serviço é fechada no caixa.'}
          </div>
          {(q || filter !== 'all') && (
            <button
              style={{ ...btnLight, marginTop: 14 }}
              onClick={() => {
                setFilter('all')
                setQInput('')
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {!list.loading &&
        !list.error &&
        list.items.map((e) => {
          const st = statusOf(e)
          const on = selected.has(e.id)
          const substituida = Boolean(e.substituidaPorId)
          const sub =
            e.status === 'REJECTED'
              ? reasonOf(e)
              : e.status === 'PENDING' || e.status === 'PROCESSING'
                ? 'Enviando para a Receita…'
                : [
                    e.nfseNumber ? `Nº ${e.nfseNumber}` : null,
                    e.tomadorCpf ? `CPF ${e.tomadorCpf}` : null,
                    substituida ? 'substituída' : null,
                    e.substitutaDeId ? 'substitui outra nota' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
          const subColor = e.status === 'REJECTED' ? pill.bad.color : e.status === 'AUTHORIZED' ? '#4b4b52' : pill.warn.color
          return (
            <div key={e.id} className="nl-row" data-on={on} style={{ position: 'relative', opacity: substituida ? 0.6 : 1 }}>
              <label className="nl-check">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => toggle(e)}
                  aria-label={`Selecionar nota de ${e.tomadorNome ?? 'consumidor'}`}
                />
              </label>
              <div style={{ minWidth: 0, padding: '10px 0' }}>
                <div className="nl-name" style={{ textDecoration: substituida ? 'line-through' : 'none' }}>
                  {e.tomadorNome ?? 'Consumidor não identificado'}
                </div>
                {sub && (
                  <div className="nl-sub" style={{ color: subColor }} title={e.errorMessage ?? undefined}>
                    {sub}
                  </div>
                )}
                <div className="nl-m nl-sub">
                  {e.discriminacao} · {fmtWhen(e.createdAt)}
                </div>
                <div className="nl-m" style={{ marginTop: 6 }}>
                  <span className="nl-pill" style={pill[st.tone]}>{st.label}</span>
                </div>
              </div>
              <div className="nl-svc" title={e.discriminacao}>{e.discriminacao}</div>
              <div className="nl-date">{fmtWhen(e.createdAt)}</div>
              <div className="nl-val">{brl(e.valorServicos)}</div>
              <div className="nl-st" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <span className="nl-pill" style={pill[st.tone]}>{st.label}</span>
              </div>
              <div style={{ position: 'relative' }}>
                <button
                  className="nl-more"
                  aria-label={`Ações da nota de ${e.tomadorNome ?? 'consumidor'}`}
                  aria-haspopup="menu"
                  aria-expanded={menu === e.id}
                  onClick={() => setMenu(menu === e.id ? null : e.id)}
                >
                  <MoreHorizontal size={18} />
                </button>
                {menu === e.id && (
                  <div className="nl-menu" role="menu" style={{ top: 46, right: 0 }}>
                    {e.status === 'AUTHORIZED' && (
                      <>
                        <button role="menuitem" onClick={() => { setMenu(null); setPreview(e) }}>
                          Ver comprovante
                        </button>
                        <button role="menuitem" onClick={() => baixarXml(e)}>
                          Baixar XML da nota
                        </button>
                      </>
                    )}
                    {e.status === 'REJECTED' && (
                      <button role="menuitem" onClick={() => { setMenu(null); setConfirmReemit([e.id]) }}>
                        Reemitir nota
                      </button>
                    )}
                    {e.podeSubstituir === true && (
                      <>
                        <div style={{ height: 1, background: fill.line, margin: '4px 0' }} />
                        <button role="menuitem" onClick={() => { setMenu(null); setSubstituir(e) }}>
                          Substituir nota
                        </button>
                        <div style={{ padding: '0 12px 8px', fontSize: 12, color: '#6b6b73' }}>Até 72h depois da emissão</div>
                      </>
                    )}
                    {substituida && (
                      <div style={{ padding: '10px 12px', fontSize: 12.5, color: '#4b4b52' }}>
                        Esta nota foi substituída e não vale mais.
                      </div>
                    )}
                    {e.status !== 'AUTHORIZED' && e.status !== 'REJECTED' && !substituida && (
                      <div style={{ padding: '10px 12px', fontSize: 12.5, color: '#4b4b52' }}>Aguardando a resposta da Receita.</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}

      {!list.loading && !list.error && list.items.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 18px',
            borderTop: `1px solid ${fill.line}`,
            fontSize: 13,
            color: '#4b4b52',
          }}
        >
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {list.items.length} de {list.counts[filter]} · valem {brl(list.valid.total)}
          </span>
          {list.nextCursor && (
            <button style={btnLight} onClick={list.loadMore} disabled={list.loadingMore}>
              {list.loadingMore ? 'Carregando…' : 'Carregar mais'}
            </button>
          )}
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            margin: '0 18px 14px',
            padding: '10px 14px',
            borderRadius: 12,
            fontSize: 13.5,
            background: notice.ok ? pill.ok.background : pill.bad.background,
            color: notice.ok ? pill.ok.color : pill.bad.color,
          }}
        >
          {notice.text}
        </div>
      )}

      {selected.size > 0 && (
        <div className="nl-bar" role="toolbar" aria-label="Ações das notas selecionadas">
          <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', marginRight: 8 }}>
            {selected.size} {selected.size === 1 ? 'selecionada' : 'selecionadas'} · {brl(pickedTotal)}
          </span>
          {rejectedIds.length > 0 && (
            <button style={{ background: fill.good, color: '#fff' }} disabled={busy !== null} onClick={() => setConfirmReemit(rejectedIds)}>
              {busy === 'reemit' ? 'Reemitindo…' : `Reemitir ${rejectedIds.length}`}
            </button>
          )}
          <button className="nl-ghost" disabled={busy !== null || authorized.length === 0} onClick={doXml}>
            {busy === 'xml' ? 'Gerando…' : 'Baixar XML (.zip)'}
          </button>
          <button
            className="nl-ghost"
            disabled={busy !== null || authorized.length === 0 || authorized.length > RECEIPTS_MAX}
            title={authorized.length > RECEIPTS_MAX ? `Até ${RECEIPTS_MAX} comprovantes por vez` : undefined}
            onClick={doReceipts}
          >
            {busy === 'receipts' ? 'Gerando…' : 'Comprovantes (.zip)'}
          </button>
          <button className="nl-ghost" disabled={busy !== null} onClick={doCsv}>
            Planilha
          </button>
          <button className="nl-ghost" aria-label="Limpar seleção" onClick={clearSel} style={{ width: 42, padding: 0, background: 'transparent' }}>
            <X size={18} />
          </button>
        </div>
      )}

      <FisConfirm
        open={confirmReemit !== null}
        tone="good"
        title={confirmReemit && confirmReemit.length > 1 ? `Reemitir ${confirmReemit.length} notas?` : 'Reemitir esta nota?'}
        confirmLabel="Reemitir"
        onConfirm={() => confirmReemit && doReemit(confirmReemit)}
        onCancel={() => setConfirmReemit(null)}
      >
        A nota vai de novo para a Receita com os dados atuais da venda. Leva alguns segundos.
      </FisConfirm>

      {preview && <ReceiptPreviewModal emission={preview} onClose={() => setPreview(null)} />}
      {substituir && (
        <SubstituirModal
          emission={substituir}
          onClose={() => setSubstituir(null)}
          onDone={() => {
            setSubstituir(null)
            onChanged()
          }}
        />
      )}
    </div>
  )
}

