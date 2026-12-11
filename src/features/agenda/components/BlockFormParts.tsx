'use client'
// src/features/agenda/components/BlockFormParts.tsx
// @eligi:block-form-parts - pecas comuns do criar (BlockModal) e do editar
// (BlockEditModal) bloqueio, direcao B "Placas gigantes" (dez/2026).
// Uma fonte so: antes o editar tinha <select> nativo, rotulos de 11px e botao
// vermelho de remover, enquanto o criar ja estava no padrao novo.

import { AlertTriangle, PenLine, Sun, Users, Utensils } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AgendaBooking, AgendaProfessional } from '../types'
import { brand } from '@/shared/brand.generated'
import { colors, typography, transitions } from '@/shared/theme'
import { BLOCK_NUDGE_MIN, blockDurationLabel, nudgeLimits } from '../utils/blockTime'

export const BLOCK_INK    = brand.surfaceLight.ink
export const BLOCK_LABEL  = brand.surfaceLight.ink2 // 4.5:1 sobre branco (ink3 nao passa)
export const BLOCK_BORDER = colors.gray.borderMd
const FILL = colors.gray.hover

export type BlockPreset = 'Almoço' | 'Reunião' | 'Folga' | 'outro'
export const BLOCK_PRESETS: { id: BlockPreset; label: string; Icon: LucideIcon }[] = [
  { id: 'Almoço',  label: 'Almoço',  Icon: Utensils },
  { id: 'Reunião', label: 'Reunião', Icon: Users },
  { id: 'Folga',   label: 'Folga',   Icon: Sun },
  { id: 'outro',   label: 'Outro',   Icon: PenLine },
]

/** Motivo padrao quando nenhum e escolhido (o mesmo do criar). */
export const BLOCK_DEFAULT_REASON = 'Indisponível'
const DEFAULT_REASONS = new Set(['indisponível', 'indisponivel', 'indisponibilidade', ''])

/** Bloqueio existente -> estado inicial dos blocos de motivo. */
export function presetFromReason(reason: string | null | undefined): { preset: BlockPreset | null; text: string } {
  const r = (reason ?? '').trim()
  if (DEFAULT_REASONS.has(r.toLowerCase())) return { preset: null, text: '' }
  const hit = BLOCK_PRESETS.find(p => p.id !== 'outro' && p.id.toLowerCase() === r.toLowerCase())
  if (hit) return { preset: hit.id, text: '' }
  return { preset: 'outro', text: r }
}

/** Estado dos blocos -> motivo gravado. */
export function reasonFromPreset(preset: BlockPreset | null, text: string): string {
  if (preset && preset !== 'outro') return preset
  return text.trim() || BLOCK_DEFAULT_REASON
}

export function BlockFormStyle() {
  return (
    <style>{`
      .bm-lbl{display:block;font-size:12px;font-weight:${typography.weight.bold};color:${BLOCK_LABEL};letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px}
      .bm-plates{display:grid;grid-template-columns:1fr;gap:8px;margin-bottom:22px}
      .bm-plate{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"m t p";align-items:center;gap:8px;padding:14px 12px;border:1px solid ${BLOCK_BORDER};border-radius:22px;background:#fff}
      .bm-minus{grid-area:m}.bm-plus{grid-area:p}.bm-time{grid-area:t}
      .bm-nudge{width:60px;height:60px;border-radius:30px;border:0;background:${FILL};color:${BLOCK_INK};font-size:16px;font-weight:${typography.weight.bold};font-family:${typography.fontFamily};cursor:pointer;transition:background ${transitions.fast}}
      .bm-nudge:hover:not(:disabled){background:rgba(0,0,0,0.08)}
      .bm-nudge:disabled{opacity:.35;cursor:not-allowed}
      .bm-time{position:relative;display:flex;flex-direction:column;align-items:center;border-radius:14px;padding:4px 0;cursor:pointer}
      .bm-time:focus-within{outline:2px solid ${colors.red.DEFAULT};outline-offset:2px;box-shadow:0 0 0 4px rgba(220,38,38,.35)}
      .bm-time select{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer}
      .bm-time select:disabled{cursor:not-allowed}
      .bm-num{font-family:${typography.fontFamilyDisplay};font-size:56px;line-height:1;font-weight:${typography.weight.bold};letter-spacing:-0.04em;color:${BLOCK_INK};font-variant-numeric:tabular-nums}
      .bm-dur{display:flex;justify-content:center}
      .bm-pill{height:32px;padding:0 14px;border-radius:16px;background:${BLOCK_INK};color:#fff;font-size:14px;font-weight:${typography.weight.bold};display:inline-flex;align-items:center;white-space:nowrap}
      .bm-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .bm-tile{height:64px;border-radius:18px;display:flex;align-items:center;gap:12px;padding:0 16px;font-size:16px;font-weight:${typography.weight.semibold};font-family:${typography.fontFamily};cursor:pointer;transition:background ${transitions.fast},color ${transitions.fast}}
      .bm-tile:disabled,.bm-chip:disabled{cursor:not-allowed;opacity:.55}
      .bm-chip{height:44px;padding:0 16px;border-radius:22px;font-size:15px;font-weight:${typography.weight.semibold};font-family:${typography.fontFamily};cursor:pointer;white-space:nowrap;flex:none}
      .bm-input{width:100%;height:52px;margin-top:10px;padding:0 16px;border-radius:16px;border:1px solid ${BLOCK_BORDER};background:#fff;color:${BLOCK_INK};font-size:16px;font-family:${typography.fontFamily};box-sizing:border-box}
      .bm-input:focus{outline:2px solid ${colors.red.DEFAULT};outline-offset:1px}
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
  )
}

export function BlockError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="alert" style={{ marginBottom:14, padding:'10px 14px', borderRadius:14, background:colors.red.subtle, border:`1px solid ${colors.red.border}`, color:colors.red.dark, fontSize:14 }}>
      {message}
    </div>
  )
}

export function BlockProfChips({ profs, value, onChange, disabled = false }: {
  profs: AgendaProfessional[]; value: string; onChange: (id: string) => void; disabled?: boolean
}) {
  if (profs.length < 2) return null
  return (
    <div style={{ marginBottom:22 }}>
      <span className="bm-lbl">Profissional</span>
      <div role="radiogroup" aria-label="Profissional" style={{ display:'flex', gap:8, overflowX:'auto', paddingBottom:2, scrollbarWidth:'none' }}>
        {profs.map(p => {
          const on = p.id === value
          return (
            <button key={p.id} type="button" role="radio" aria-checked={on} className="bm-chip" disabled={disabled} onClick={() => onChange(p.id)}
              style={{ border:`1px solid ${on ? BLOCK_INK : BLOCK_BORDER}`, background:on ? BLOCK_INK : '#fff', color:on ? '#fff' : BLOCK_INK }}>
              {p.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface PlatesProps {
  startTime: string
  endTime: string
  startOptions: string[]
  endOptions: string[]
  onPickStart: (v: string) => void
  onPickEnd: (v: string) => void
  onNudge: (which: 'start' | 'end', delta: number) => void
  disabled?: boolean
}

export function BlockTimePlates({ startTime, endTime, startOptions, endOptions, onPickStart, onPickEnd, onNudge, disabled = false }: PlatesProps) {
  const limits   = nudgeLimits(startTime, endTime)
  const durLabel = blockDurationLabel(startTime, endTime)
  const plate = (
    which: 'start' | 'end', label: string, value: string, options: string[],
    onPick: (v: string) => void, canDown: boolean, canUp: boolean,
  ) => (
    <div className="bm-plate">
      <button type="button" className="bm-nudge bm-minus" disabled={disabled || !canDown} onClick={() => onNudge(which, -BLOCK_NUDGE_MIN)} aria-label={`${label}: ${BLOCK_NUDGE_MIN} minutos antes`}>−{BLOCK_NUDGE_MIN}</button>
      <label className="bm-time">
        <span className="bm-lbl" style={{ marginBottom:2 }}>{label}</span>
        <span className="bm-num">{value}</span>
        <select value={value} disabled={disabled} onChange={e => onPick(e.target.value)} aria-label={`Horário: ${label.toLowerCase()}`}>
          {options.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <button type="button" className="bm-nudge bm-plus" disabled={disabled || !canUp} onClick={() => onNudge(which, BLOCK_NUDGE_MIN)} aria-label={`${label}: ${BLOCK_NUDGE_MIN} minutos depois`}>+{BLOCK_NUDGE_MIN}</button>
    </div>
  )
  return (
    <div className="bm-plates">
      {plate('start', 'Começa', startTime, startOptions, onPickStart, limits.startDown, limits.startUp)}
      <div className="bm-dur"><span className="bm-pill">{durLabel} bloqueado</span></div>
      {plate('end', 'Termina', endTime, endOptions, onPickEnd, limits.endDown, limits.endUp)}
    </div>
  )
}

export function BlockConflictNote({ conflicts }: { conflicts: AgendaBooking[] }) {
  if (conflicts.length === 0) return null
  return (
    <div role="status" style={{ display:'flex', gap:10, alignItems:'flex-start', marginBottom:22, padding:'12px 14px', borderRadius:14, background:'#fffbeb', border:'1px solid #fde68a', color:'#78350f', fontSize:14, lineHeight:1.45 }}>
      <AlertTriangle size={20} color={brand.functionalLegacy.amberInk} strokeWidth={2} aria-hidden style={{ flex:'none', marginTop:1 }} />
      <span>
        <b>{conflicts.length === 1
          ? `${conflicts[0].clientName} está marcado às ${conflicts[0].start}.`
          : `${conflicts.length} clientes estão marcados nesse horário.`}</b>{' '}
        O bloqueio não cancela esses agendamentos.
      </span>
    </div>
  )
}

export function BlockReasonTiles({ preset, onPreset, text, onText, disabled = false, autoFocusText = true }: {
  preset: BlockPreset | null; onPreset: (p: BlockPreset | null) => void
  text: string; onText: (v: string) => void; disabled?: boolean; autoFocusText?: boolean
}) {
  return (
    <div>
      <span className="bm-lbl">Motivo <span style={{ fontWeight:typography.weight.medium, letterSpacing:0, textTransform:'none' }}>(opcional)</span></span>
      <div className="bm-tiles">
        {BLOCK_PRESETS.map(({ id, label, Icon }) => {
          const on = preset === id
          return (
            <button key={id} type="button" aria-pressed={on} className="bm-tile" disabled={disabled} onClick={() => onPreset(on ? null : id)}
              style={{ border:`1px solid ${on ? BLOCK_INK : BLOCK_BORDER}`, background:on ? BLOCK_INK : '#fff', color:on ? '#fff' : BLOCK_INK }}>
              <Icon size={22} strokeWidth={2} aria-hidden />{label}
            </button>
          )
        })}
      </div>
      {preset === 'outro' && (
        <input
          className="bm-input"
          value={text}
          onChange={e => onText(e.target.value)}
          placeholder="Escreva o motivo…"
          aria-label="Motivo do bloqueio"
          maxLength={120}
          disabled={disabled}
          autoFocus={autoFocusText}
        />
      )}
    </div>
  )
}
