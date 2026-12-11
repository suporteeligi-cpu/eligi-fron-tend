'use client'
// src/features/agenda/components/BlockModal.tsx
// @eligi:bm-placas - redesign dez/2026, direcao B "Placas gigantes" + aviso da C.
// Inicio e fim em placas grandes (-15/+15 e toque no numero abre a lista completa
// no passo da grade), motivo em blocos, um botao principal com a duracao.
// Regras intactas: permissao por profissional, aviso de cliente marcado, POST /blocks.

import { useState } from 'react'
import { Ban } from 'lucide-react'
import { AgendaBooking, AgendaProfessional } from '../types'
import { typography, transitions } from '@/shared/theme'
import MobileSheet from '@/app/components/ui/MobileSheet'
import api from '@/shared/lib/apiClient'
import dayjs from 'dayjs'
import {
  blockStartOptions, blockEndOptions, nextBlockEnd, blockConflicts, // @eligi:bt-import-bm @eligi:bg-bm-fn
  nudgeBlock, blockDurationLabel,
} from '../utils/blockTime'
import { useBlockPermission } from '../hooks/useBlockPermission'
import {
  BlockFormStyle, BlockError, BlockProfChips, BlockTimePlates, BlockConflictNote, BlockReasonTiles,
  BLOCK_INK, BLOCK_BORDER, reasonFromPreset, type BlockPreset,
} from './BlockFormParts' // @eligi:bm-uses-parts

interface Props {
  professionals:  AgendaProfessional[]
  bookings?:      AgendaBooking[] // @eligi:bg-bm-prop
  selectedDate:   Date
  initialTime?:   string
  initialProfId?: string
  onClose:        () => void
  onCreated:      (block: { id: string; professionalId: string; date: string; startTime: string; endTime: string; reason: string | null }) => void
}

export default function BlockModal({ professionals, bookings, selectedDate, initialTime, initialProfId, onClose, onCreated }: Props) { // @eligi:bg-bm-sig
  // @eligi:bp-bm-state - so oferece quem o usuario pode bloquear
  const { canFor } = useBlockPermission()
  const allowedProfs = professionals.filter(p => canFor(p.id))
  const [profId,    setProfId]    = useState(() =>
    initialProfId && canFor(initialProfId) ? initialProfId : (allowedProfs[0]?.id ?? ''))
  const [startTime, setStartTime] = useState(initialTime ?? '09:00')
  const [endTime,   setEndTime]   = useState(nextBlockEnd(initialTime ?? '09:00'))
  const [preset,    setPreset]    = useState<BlockPreset | null>(null)
  const [reason,    setReason]    = useState('')
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  const dateStr   = dayjs(selectedDate).format('YYYY-MM-DD')
  const dateLabel = dayjs(selectedDate).format('ddd, DD [de] MMM').replace(/^\w/, c => c.toUpperCase())
  const startOptions = blockStartOptions(startTime) // @eligi:bt-opts-bm
  const endOptions   = blockEndOptions(startTime, endTime)
  const conflicts    = blockConflicts(bookings ?? [], profId, startTime, endTime) // @eligi:bg-bm-calc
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
    const finalReason = reasonFromPreset(preset, reason)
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
      <button type="button" className="bm-cancel" onClick={onClose} style={{ height:56, padding:'0 22px', borderRadius:16, border:`1px solid ${BLOCK_BORDER}`, background:'#fff', fontSize:16, fontWeight:typography.weight.semibold, cursor:'pointer', color:BLOCK_INK, fontFamily:typography.fontFamily }}>
        Cancelar
      </button>
      <button type="button" onClick={handleSave} disabled={saving} style={{ flex:1, height:56, borderRadius:16, border:'none', background:BLOCK_INK, color:'#fff', fontSize:18, fontWeight:typography.weight.bold, cursor:saving?'not-allowed':'pointer', opacity:saving?0.7:1, fontFamily:typography.fontFamilyDisplay, transition:transitions.base }}>
        {saving ? 'Salvando...' : `Bloquear ${durLabel}`}
      </button>
    </div>
  )

  return (
    <MobileSheet
      open
      onClose={onClose}
      title="Bloquear horário"
      subtitle={dateLabel}
      icon={<Ban size={18} color={BLOCK_INK} strokeWidth={2} />}
      footer={footer}
      maxWidth={660}
    >
      <BlockFormStyle />
      <BlockError message={error} />
      <BlockProfChips profs={allowedProfs} value={profId} onChange={setProfId} />{/* @eligi:bp-bm-list @eligi:bp-bm-opts */}
      <BlockTimePlates
        startTime={startTime} endTime={endTime}
        startOptions={startOptions} endOptions={endOptions}
        onPickStart={pickStart} onPickEnd={setEndTime} onNudge={nudge}
      />{/* @eligi:bt-start-bm @eligi:bt-end-bm */}
      <BlockConflictNote conflicts={conflicts} />{/* @eligi:bg-bm-warn */}
      <BlockReasonTiles preset={preset} onPreset={setPreset} text={reason} onText={setReason} />
    </MobileSheet>
  )
}
