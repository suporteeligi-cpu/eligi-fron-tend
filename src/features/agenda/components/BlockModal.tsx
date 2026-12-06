'use client'
// src/features/agenda/components/BlockModal.tsx
// @eligi:bm-placas - redesign dez/2026, direcao B "Placas gigantes" + aviso da C.
// Inicio e fim em placas grandes (-15/+15 e toque no numero abre a lista completa
// no passo da grade), motivo em blocos, um botao principal com a duracao.
// Regras intactas: permissao por profissional, aviso de cliente marcado, POST /blocks.

import { useState } from 'react'
import { AlertTriangle, Ban, PenLine, Sun, Users, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AgendaBooking, AgendaProfessional } from '../types'
import { brand } from '@/shared/brand.generated' // @eligi:bg-bm-import
import { colors, typography, transitions } from '@/shared/theme'
import MobileSheet from '@/app/components/ui/MobileSheet'
import api from '@/shared/lib/apiClient'
import dayjs from 'dayjs'
import {
  blockStartOptions, blockEndOptions, nextBlockEnd, blockConflicts, // @eligi:bt-import-bm @eligi:bg-bm-fn
  nudgeBlock, nudgeLimits, blockDurationLabel, BLOCK_NUDGE_MIN,
} from '../utils/blockTime'
import { useBlockPermission } from '../hooks/useBlockPermission'

interface Props {
  professionals:  AgendaProfessional[]
  bookings?:      AgendaBooking[] // @eligi:bg-bm-prop
  selectedDate:   Date
  initialTime?:   string
  initialProfId?: string
  onClose:        () => void
  onCreated:      (block: { id: string; professionalId: string; date: string; startTime: string; endTime: string; reason: string | null }) => void
}

const INK    = brand.surfaceLight.ink
const LABEL  = brand.surfaceLight.ink2 // 4.5:1 sobre branco (ink3 nao passa)
const BORDER = colors.gray.borderMd
const FILL   = colors.gray.hover

type Preset = 'Almoço' | 'Reunião' | 'Folga' | 'outro'
const PRESETS: { id: Preset; label: string; Icon: LucideIcon }[] = [
  { id: 'Almoço',  label: 'Almoço',  Icon: Utensils },
  { id: 'Reunião', label: 'Reunião', Icon: Users },
  { id: 'Folga',   label: 'Folga',   Icon: Sun },
  { id: 'outro',   label: 'Outro',   Icon: PenLine },
]

export default function BlockModal({ professionals, bookings, selectedDate, initialTime, initialProfId, onClose, onCreated }: Props) { // @eligi:bg-bm-sig
  // @eligi:bp-bm-state - so oferece quem o usuario pode bloquear
  const { canFor } = useBlockPermission()
  const allowedProfs = professionals.filter(p => canFor(p.id))
  const [profId,    setProfId]    = useState(() =>
    initialProfId && canFor(initialProfId) ? initialProfId : (allowedProfs[0]?.id ?? ''))
  const [startTime, setStartTime] = useState(initialTime ?? '09:00')
  const [endTime,   setEndTime]   = useState(nextBlockEnd(initialTime ?? '09:00'))
  const [preset,    setPreset]    = useState<Preset | null>(null)
  const [reason,    setReason]    = useState('')
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  const dateStr   = dayjs(selectedDate).format('YYYY-MM-DD')
  const dateLabel = dayjs(selectedDate).format('ddd, DD [de] MMM').replace(/^\w/, c => c.toUpperCase())
  const startOptions = blockStartOptions(startTime) // @eligi:bt-opts-bm
  const endOptions   = blockEndOptions(startTime, endTime)
  const conflicts    = blockConflicts(bookings ?? [], profId, startTime, endTime) // @eligi:bg-bm-calc
  const limits       = nudgeLimits(startTime, endTime)
  const durLabel     = blockDurationLabel(startTime, endTime)

  function nudge(which: 'start' | 'end', delta: number) {
    const next = nudgeBlock(startTime, endTime, which, delta)
    setStartTime(next.start); setEndTime(next.end)
  }

  function pickStart(v: string) {
    setStartTime(v)
    if (v >= endTime) setEndTime(nextBlockEnd(v))
  }

  async function handleSave() {
    if (!profId) { setError(allowedProfs.length ? 'Selecione um profissional' : 'Você só pode bloquear a sua própria agenda'); return } // @eligi:bp-bm-save
    if (startTime >= endTime) { setError('Horário de início deve ser antes do fim'); return }
    const finalReason = preset && preset !== 'outro' ? preset : (reason.trim() || 'Indisponível')
    try {
      setSaving(true); setError(null)
      const res   = await api.post('/blocks', { professionalId: profId, date: dateStr, startTime, endTime, reason: finalReason })
      const block = res.data?.data ?? res.data
      onCreated(block); onClose()
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Erro ao criar bloqueio'
      setError(msg)
    } finally { setSaving(false) }
  }

  const footer = (
    <div style={{ display:'flex', gap:10 }}>
      <button type="button" className="bm-cancel" onClick={onClose} style={{ height:56, padding:'0 22px', borderRadius:16, border:`1px solid ${BORDER}`, background:'#fff', fontSize:16, fontWeight:typography.weight.semibold, cursor:'pointer', color:INK, fontFamily:typography.fontFamily }}>
        Cancelar
      </button>
      <button type="button" onClick={handleSave} disabled={saving} style={{ flex:1, height:56, borderRadius:16, border:'none', background:INK, color:'#fff', fontSize:18, fontWeight:typography.weight.bold, cursor:saving?'not-allowed':'pointer', opacity:saving?0.7:1, fontFamily:typography.fontFamilyDisplay, transition:transitions.base }}>
        {saving ? 'Salvando...' : `Bloquear ${durLabel}`}
      </button>
    </div>
  )

  const plate = (
    which: 'start' | 'end', label: string, value: string, options: string[],
    onPick: (v: string) => void, canDown: boolean, canUp: boolean,
  ) => (
    <div className="bm-plate">
      <button type="button" className="bm-nudge bm-minus" disabled={!canDown} onClick={() => nudge(which, -BLOCK_NUDGE_MIN)} aria-label={`${label}: ${BLOCK_NUDGE_MIN} minutos antes`}>−{BLOCK_NUDGE_MIN}</button>
      <label className="bm-time">
        <span className="bm-lbl" style={{ marginBottom:2 }}>{label}</span>
        <span className="bm-num">{value}</span>
        <select value={value} onChange={e => onPick(e.target.value)} aria-label={`Horário: ${label.toLowerCase()}`}>
          {options.map(t => <option key={t} value={t}>{t}</option>)}{/* @eligi:bt-start-bm @eligi:bt-end-bm */}
        </select>
      </label>
      <button type="button" className="bm-nudge bm-plus" disabled={!canUp} onClick={() => nudge(which, BLOCK_NUDGE_MIN)} aria-label={`${label}: ${BLOCK_NUDGE_MIN} minutos depois`}>+{BLOCK_NUDGE_MIN}</button>
    </div>
  )

  return (
    <MobileSheet
      open
      onClose={onClose}
      title="Bloquear horário"
      subtitle={dateLabel}
      icon={<Ban size={18} color={colors.slate.DEFAULT} strokeWidth={2} />}
      footer={footer}
      maxWidth={660}
    >
      <style>{`
        .bm-lbl{display:block;font-size:12px;font-weight:${typography.weight.bold};color:${LABEL};letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
        .bm-plates{display:grid;grid-template-columns:1fr;gap:8px;margin-bottom:22px}
        .bm-plate{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"m t p";align-items:center;gap:8px;padding:14px 12px;border:1px solid ${BORDER};border-radius:22px;background:#fff}
        .bm-minus{grid-area:m}.bm-plus{grid-area:p}.bm-time{grid-area:t}
        .bm-nudge{width:60px;height:60px;border-radius:30px;border:0;background:${FILL};color:${INK};font-size:16px;font-weight:${typography.weight.bold};font-family:${typography.fontFamily};cursor:pointer;transition:background ${transitions.fast}}
        .bm-nudge:hover:not(:disabled){background:rgba(0,0,0,0.08)}
        .bm-nudge:disabled{opacity:.35;cursor:not-allowed}
        .bm-time{position:relative;display:flex;flex-direction:column;align-items:center;border-radius:14px;padding:4px 0;cursor:pointer}
        .bm-time:focus-within{outline:2px solid ${colors.red.DEFAULT};outline-offset:2px;box-shadow:0 0 0 4px rgba(220,38,38,.35)}
        .bm-time select{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer}
        .bm-num{font-family:${typography.fontFamilyDisplay};font-size:56px;line-height:1;font-weight:${typography.weight.bold};letter-spacing:-0.04em;color:${INK};font-variant-numeric:tabular-nums}
        .bm-dur{display:flex;justify-content:center}
        .bm-pill{height:32px;padding:0 14px;border-radius:16px;background:${INK};color:#fff;font-size:14px;font-weight:${typography.weight.bold};display:inline-flex;align-items:center;white-space:nowrap}
        .bm-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        .bm-tile{height:64px;border-radius:18px;display:flex;align-items:center;gap:12px;padding:0 16px;font-size:16px;font-weight:${typography.weight.semibold};font-family:${typography.fontFamily};cursor:pointer;transition:background ${transitions.fast},color ${transitions.fast}}
        .bm-chip{height:44px;padding:0 16px;border-radius:22px;font-size:15px;font-weight:${typography.weight.semibold};font-family:${typography.fontFamily};cursor:pointer;white-space:nowrap;flex:none}
        .bm-input{width:100%;height:52px;margin-top:10px;padding:0 16px;border-radius:16px;border:1px solid ${BORDER};background:#fff;color:${INK};font-size:16px;font-family:${typography.fontFamily};box-sizing:border-box}
        .bm-cancel{display:none}
        @media (min-width:768px){
          .bm-plates{grid-template-columns:1fr auto 1fr;align-items:center;gap:12px}
          .bm-plate{grid-template-columns:1fr 1fr;grid-template-areas:"t t" "m p";justify-items:center;padding:16px 12px}
          .bm-nudge{width:64px;height:44px;border-radius:22px;font-size:15px}
          .bm-num{font-size:60px}
          .bm-pill{height:30px;font-size:13px;padding:0 12px}
          .bm-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}
          .bm-tile{justify-content:center;gap:10px}
          .bm-cancel{display:block}
        }
      `}</style>

      {error && (
        <div role="alert" style={{ marginBottom:14, padding:'10px 14px', borderRadius:14, background:colors.red.subtle, border:`1px solid ${colors.red.border}`, color:colors.red.dark, fontSize:14 }}>
          {error}
        </div>
      )}

      {/* Profissional */}
      {allowedProfs.length > 1 && ( /* @eligi:bp-bm-list */
        <div style={{ marginBottom:22 }}>
          <span className="bm-lbl">Profissional</span>
          <div role="radiogroup" aria-label="Profissional" style={{ display:'flex', gap:8, overflowX:'auto', paddingBottom:2, scrollbarWidth:'none' }}>
            {allowedProfs.map(p => { /* @eligi:bp-bm-opts */
              const on = p.id === profId
              return (
                <button key={p.id} type="button" role="radio" aria-checked={on} className="bm-chip" onClick={() => setProfId(p.id)}
                  style={{ border:`1px solid ${on ? INK : BORDER}`, background:on ? INK : '#fff', color:on ? '#fff' : INK }}>
                  {p.name}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Horarios */}
      <div className="bm-plates">
        {plate('start', 'Começa', startTime, startOptions, pickStart, limits.startDown, limits.startUp)}
        <div className="bm-dur"><span className="bm-pill">{durLabel} bloqueado</span></div>
        {plate('end', 'Termina', endTime, endOptions, setEndTime, limits.endDown, limits.endUp)}
      </div>

      {conflicts.length > 0 && ( /* @eligi:bg-bm-warn */
        <div role="status" style={{ display:'flex', gap:10, alignItems:'flex-start', marginBottom:22, padding:'12px 14px', borderRadius:14, background:'#fffbeb', border:'1px solid #fde68a', color:'#78350f', fontSize:14, lineHeight:1.45 }}>
          <AlertTriangle size={20} color={brand.functionalLegacy.amberInk} strokeWidth={2} aria-hidden style={{ flex:'none', marginTop:1 }} />
          <span>
            <b>{conflicts.length === 1
              ? `${conflicts[0].clientName} está marcado às ${conflicts[0].start}.`
              : `${conflicts.length} clientes estão marcados nesse horário.`}</b>{' '}
            O bloqueio não cancela esses agendamentos.
          </span>
        </div>
      )}

      {/* Motivo */}
      <div>
        <span className="bm-lbl">Motivo <span style={{ fontWeight:typography.weight.medium, letterSpacing:0, textTransform:'none' }}>(opcional)</span></span>
        <div className="bm-tiles">
          {PRESETS.map(({ id, label, Icon }) => {
            const on = preset === id
            return (
              <button key={id} type="button" aria-pressed={on} className="bm-tile" onClick={() => setPreset(on ? null : id)}
                style={{ border:`1px solid ${on ? INK : BORDER}`, background:on ? INK : '#fff', color:on ? '#fff' : INK }}>
                <Icon size={22} strokeWidth={2} aria-hidden />{label}
              </button>
            )
          })}
        </div>
        {preset === 'outro' && (
          <input
            className="bm-input"
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Escreva o motivo…"
            aria-label="Motivo do bloqueio"
            autoFocus
          />
        )}
      </div>
    </MobileSheet>
  )
}
