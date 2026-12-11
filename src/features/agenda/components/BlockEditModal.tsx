'use client'
// src/features/agenda/components/BlockEditModal.tsx
// @eligi:bem-placas - dez/2026: mesmo visual do criar (BlockModal, direcao B
// "Placas gigantes"), pecas em BlockFormParts. Sem botao vermelho: salvar e
// preto; remover e claro e pede confirmacao na propria janela.
// Regras intactas: permissao por profissional (@eligi:bp-em-flags), aviso de
// cliente marcado (@eligi:bg-em-warn), PUT /blocks/:id, remover so fecha depois
// que o servidor confirmou (@eligi:bd-await-del).

import { useState } from 'react'
import { Ban, Trash2 } from 'lucide-react'
import { AgendaBlock, AgendaBooking, AgendaProfessional } from '../types'
import { typography, transitions } from '@/shared/theme'
import MobileSheet from '@/app/components/ui/MobileSheet'
import api from '@/shared/lib/apiClient'
import dayjs from 'dayjs'
import {
  blockStartOptions, blockEndOptions, nextBlockEnd, blockConflicts, // @eligi:bt-import-em @eligi:bg-em-fn
  nudgeBlock, blockDurationLabel,
} from '../utils/blockTime'
import { useBlockPermission } from '../hooks/useBlockPermission'
import { getApiError } from '../utils/api-error'
import {
  BlockFormStyle, BlockError, BlockProfChips, BlockTimePlates, BlockConflictNote, BlockReasonTiles,
  BLOCK_INK, BLOCK_BORDER, BLOCK_LABEL, presetFromReason, reasonFromPreset, type BlockPreset,
} from './BlockFormParts'

interface Props {
  block:         AgendaBlock
  professionals: AgendaProfessional[]
  bookings?:     AgendaBooking[] // @eligi:bg-em-prop
  onClose:       () => void
  onDeleted:     (id: string) => Promise<void> | void // @eligi:bd-await-type
  onUpdated:     (block: AgendaBlock) => void
}

const btnBase = {
  height: 56, borderRadius: 16, fontSize: 16, fontFamily: typography.fontFamily,
  cursor: 'pointer', transition: transitions.base,
} as const

export default function BlockEditModal({ block, professionals, bookings, onClose, onDeleted, onUpdated }: Props) { // @eligi:bg-em-sig
  const initialReason = presetFromReason(block.reason)
  const [startTime,  setStartTime]  = useState(block.startTime)
  const [endTime,    setEndTime]    = useState(block.endTime)
  const [profId,     setProfId]     = useState(block.professionalId)
  const [preset,     setPreset]     = useState<BlockPreset | null>(initialReason.preset)
  const [reason,     setReason]     = useState(initialReason.text)
  const [saving,     setSaving]     = useState(false)
  const [deleting,   setDeleting]   = useState(false)
  const [error,      setError]      = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)

  const profName = professionals.find(p => p.id === block.professionalId)?.name ?? 'Profissional'
  // @eligi:bp-em-flags - quem nao pode mexer ve o bloqueio, mas nao salva nem remove
  const { canFor } = useBlockPermission()
  const canEdit      = canFor(block.professionalId)
  const allowedProfs = professionals.filter(p => p.id === block.professionalId || canFor(p.id)) // @eligi:bp-em-list
  const startOptions = blockStartOptions(startTime)
  const endOptions   = blockEndOptions(startTime, endTime)
  // O proprio bloqueio nao e cliente: blockConflicts so olha agendamentos.
  const conflicts    = blockConflicts(bookings ?? [], profId, startTime, endTime) // @eligi:bg-em-calc
  const durLabel     = blockDurationLabel(startTime, endTime)
  const dateLabel    = dayjs(block.date).format('ddd, DD [de] MMM').replace(/^\w/, c => c.toUpperCase())
  const busy         = saving || deleting

  function nudge(which: 'start' | 'end', delta: number) {
    const next = nudgeBlock(startTime, endTime, which, delta)
    setStartTime(next.start); setEndTime(next.end)
  }

  function pickStart(v: string) {
    setStartTime(v)
    if (v >= endTime) setEndTime(nextBlockEnd(v))
  }

  async function handleSave() {
    if (startTime >= endTime) { setError('Horário de início deve ser antes do fim'); return }
    try {
      setSaving(true); setError(null)
      const res     = await api.put(`/blocks/${block.id}`, { professionalId: profId, startTime, endTime, reason: reasonFromPreset(preset, reason) })
      const updated = res.data?.data ?? res.data
      onUpdated({ ...block, ...updated }); onClose()
    } catch (e: unknown) {
      setError(getApiError(e).message ?? 'Não foi possível salvar. Tente novamente.')
    } finally { setSaving(false) }
  }

  // @eligi:bd-await-del - so fecha depois que o servidor confirmou a remocao
  async function handleDelete() {
    try {
      setDeleting(true); setError(null)
      await onDeleted(block.id)
      onClose()
    } catch (e: unknown) {
      setConfirmDel(false)
      setError(getApiError(e).message ?? 'Não foi possível remover o bloqueio. Tente novamente.')
    } finally { setDeleting(false) }
  }

  const footer = confirmDel ? (
    <div role="alertdialog" aria-label="Remover bloqueio" style={{ display:'flex', flexDirection:'column', gap:10 }}>
      <p style={{ margin:0, fontSize:15, lineHeight:1.45, color:BLOCK_INK }}>
        <b>Remover este bloqueio?</b> O horário volta a ficar livre para agendamentos.
      </p>
      <div style={{ display:'flex', gap:10 }}>
        <button type="button" onClick={() => setConfirmDel(false)} disabled={deleting}
          style={{ ...btnBase, flex:1, border:`1px solid ${BLOCK_BORDER}`, background:'#fff', color:BLOCK_INK, fontWeight:typography.weight.semibold }}>
          Voltar
        </button>
        <button type="button" onClick={handleDelete} disabled={deleting} autoFocus
          style={{ ...btnBase, flex:1, border:'none', background:BLOCK_INK, color:'#fff', fontWeight:typography.weight.bold, opacity:deleting?0.7:1, cursor:deleting?'not-allowed':'pointer' }}>
          {deleting ? 'Removendo...' : 'Sim, remover'}
        </button>
      </div>
    </div>
  ) : (
    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
      {!canEdit && (
        <p style={{ margin:0, fontSize:14, color:BLOCK_LABEL, textAlign:'center' }}>
          Só o dono, o gerente ou o próprio profissional alteram este bloqueio.
        </p>
      )}
      <div style={{ display:'flex', gap:10 }}>
        <button type="button" className="bm-cancel" onClick={onClose}
          style={{ ...btnBase, padding:'0 22px', border:`1px solid ${BLOCK_BORDER}`, background:'#fff', color:BLOCK_INK, fontWeight:typography.weight.semibold }}>
          Cancelar
        </button>
        <button type="button" onClick={handleSave} disabled={busy || !canEdit} /* @eligi:bp-em-save */
          style={{ ...btnBase, flex:1, border:'none', background:BLOCK_INK, color:'#fff', fontSize:18, fontWeight:typography.weight.bold, fontFamily:typography.fontFamilyDisplay, opacity:(busy || !canEdit)?0.45:1, cursor:(busy || !canEdit)?'not-allowed':'pointer' }}>
          {saving ? 'Salvando...' : `Salvar · ${durLabel}`}
        </button>
      </div>
      {canEdit && (
        <button type="button" onClick={() => { setError(null); setConfirmDel(true) }} disabled={busy} /* @eligi:bp-em-del */
          style={{ ...btnBase, height:48, width:'100%', border:`1px solid ${BLOCK_BORDER}`, background:'#fff', color:BLOCK_INK, fontSize:15, fontWeight:typography.weight.semibold, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
          <Trash2 size={16} strokeWidth={2} aria-hidden /> Remover bloqueio
        </button>
      )}
    </div>
  )

  return (
    <MobileSheet
      open
      onClose={onClose}
      title="Editar bloqueio"
      subtitle={`${profName} · ${dateLabel}`}
      icon={<Ban size={18} color={BLOCK_INK} strokeWidth={2} />}
      footer={footer}
      maxWidth={660}
    >
      <BlockFormStyle />
      <BlockError message={error} />
      <BlockProfChips profs={allowedProfs} value={profId} onChange={setProfId} disabled={!canEdit || busy} />{/* @eligi:bp-em-opts */}
      <BlockTimePlates
        startTime={startTime} endTime={endTime}
        startOptions={startOptions} endOptions={endOptions}
        onPickStart={pickStart} onPickEnd={setEndTime} onNudge={nudge}
        disabled={!canEdit || busy}
      />{/* @eligi:bt-start-em @eligi:bt-end-em */}
      <BlockConflictNote conflicts={conflicts} />{/* @eligi:bg-em-warn */}
      <BlockReasonTiles
        preset={preset} onPreset={setPreset} text={reason} onText={setReason}
        disabled={!canEdit || busy} autoFocusText={initialReason.preset !== 'outro'}
      />
    </MobileSheet>
  )
}
