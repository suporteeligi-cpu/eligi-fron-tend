'use client'
// src/features/agenda/components/BlockModal.tsx

import { useState } from 'react'
import { Ban } from 'lucide-react'
import { AgendaBooking, AgendaProfessional } from '../types'
import { brand } from '@/shared/brand.generated' // @eligi:bg-bm-import
import { colors, typography, radius, shadows, transitions } from '@/shared/theme'
import MobileSheet from '@/app/components/ui/MobileSheet'
import api from '@/shared/lib/apiClient'
import dayjs from 'dayjs'
import { blockStartOptions, blockEndOptions, nextBlockEnd, blockConflicts } from '../utils/blockTime' // @eligi:bt-import-bm @eligi:bg-bm-fn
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

// @eligi:bt-helpers - horarios no passo da grade (utils/blockTime.ts)
const defaultEnd = nextBlockEnd

export default function BlockModal({ professionals, bookings, selectedDate, initialTime, initialProfId, onClose, onCreated }: Props) { // @eligi:bg-bm-sig
  // @eligi:bp-bm-state - so oferece quem o usuario pode bloquear
  const { canFor } = useBlockPermission()
  const allowedProfs = professionals.filter(p => canFor(p.id))
  const [profId,    setProfId]    = useState(() =>
    initialProfId && canFor(initialProfId) ? initialProfId : (allowedProfs[0]?.id ?? ''))
  const [startTime, setStartTime] = useState(initialTime ?? '09:00')
  const [endTime,   setEndTime]   = useState(defaultEnd(initialTime ?? '09:00'))
  const [reason,    setReason]    = useState('')
  const [saving,    setSaving]    = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  const dateStr  = dayjs(selectedDate).format('YYYY-MM-DD')
  const dateLabel = dayjs(selectedDate).format('ddd, DD [de] MMM').replace(/^\w/, c => c.toUpperCase())
  const startOptions = blockStartOptions(startTime) // @eligi:bt-opts-bm
  const endOptions   = blockEndOptions(startTime, endTime)
  const conflicts    = blockConflicts(bookings ?? [], profId, startTime, endTime) // @eligi:bg-bm-calc

  async function handleSave() {
    if (!profId) { setError(allowedProfs.length ? 'Selecione um profissional' : 'Você só pode bloquear a sua própria agenda'); return } // @eligi:bp-bm-save
    if (startTime >= endTime) { setError('Horário de início deve ser antes do fim'); return }
    try {
      setSaving(true); setError(null)
      const res   = await api.post('/blocks', { professionalId: profId, date: dateStr, startTime, endTime, reason: reason.trim() || "Indisponível" })
      const block = res.data?.data ?? res.data
      onCreated(block); onClose()
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Erro ao criar bloqueio'
      setError(msg)
    } finally { setSaving(false) }
  }

  const footer = (
    <div style={{ display:'flex', gap:8 }}>
      <button onClick={onClose} style={{ flex:1, padding:'12px', borderRadius:radius.sm, border:`1px solid ${colors.gray.borderMd}`, background:'transparent', fontSize:typography.scale.base, fontWeight:typography.weight.semibold, cursor:'pointer', color:typography.color.secondary, fontFamily:typography.fontFamily }}>
        Cancelar
      </button>
      <button onClick={handleSave} disabled={saving} style={{ flex:2, padding:'12px', borderRadius:radius.sm, border:'none', background:colors.slate.gradient, color:'#fff', fontSize:typography.scale.base, fontWeight:typography.weight.bold, cursor:saving?'not-allowed':'pointer', boxShadow:shadows.sm, opacity:saving?0.7:1, fontFamily:typography.fontFamily, transition:transitions.base }}>
        {saving ? 'Salvando...' : 'Criar bloqueio'}
      </button>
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
      maxWidth={400}
    >
      <style>{`
        .bm-sel{width:100%;height:42px;padding:0 12px;border-radius:${radius.sm}px;border:1px solid ${colors.gray.borderMd};background:${colors.background.surface};color:${colors.gray[900]};font-size:${typography.scale.base}px;outline:none;appearance:none;font-family:${typography.fontFamily};cursor:pointer;transition:border-color ${transitions.fast}}
        .bm-sel:focus{border-color:${colors.red.borderHover};box-shadow:0 0 0 3px ${colors.red.focusRing}}
        .bm-lbl{display:block;font-size:${typography.scale.xs}px;font-weight:${typography.weight.bold};color:${colors.gray.dimText};letter-spacing:.08em;text-transform:uppercase;margin-bottom:6px}
      `}</style>

      {error && (
        <div style={{ marginBottom:14, padding:'9px 12px', borderRadius:radius.sm, background:'rgba(220,38,38,0.06)', border:`1px solid ${colors.red.border}`, color:colors.red.dark, fontSize:typography.scale.sm }}>
          {error}
        </div>
      )}

      {/* Profissional */}
      {allowedProfs.length > 1 && ( /* @eligi:bp-bm-list */
        <div style={{ marginBottom:14 }}>
          <span className="bm-lbl">Profissional</span>
          <div style={{ position:'relative' }}>
            <select className="bm-sel" value={profId} onChange={e => setProfId(e.target.value)}>
              {allowedProfs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}{/* @eligi:bp-bm-opts */}
            </select>
            <div style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', fontSize:10, color:colors.gray.dimText }}>▾</div>
          </div>
        </div>
      )}

      {/* Horários */}
      <div style={{ display:'flex', gap:12, marginBottom:14 }}>
        <div style={{ flex:1 }}>
          <span className="bm-lbl">Início</span>
          <div style={{ position:'relative' }}>
            <select className="bm-sel" value={startTime} onChange={e => { setStartTime(e.target.value); if (e.target.value >= endTime) setEndTime(defaultEnd(e.target.value)) }}>
              {startOptions.map(t => <option key={t} value={t}>{t}</option>)}{/* @eligi:bt-start-bm */}
            </select>
            <div style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', fontSize:10, color:colors.gray.dimText }}>▾</div>
          </div>
        </div>
        <div style={{ flex:1 }}>
          <span className="bm-lbl">Fim</span>
          <div style={{ position:'relative' }}>
            <select className="bm-sel" value={endTime} onChange={e => setEndTime(e.target.value)}>
              {endOptions.map(t => <option key={t} value={t}>{t}</option>)}{/* @eligi:bt-end-bm */}
            </select>
            <div style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', pointerEvents:'none', fontSize:10, color:colors.gray.dimText }}>▾</div>
          </div>
        </div>
      </div>

      {conflicts.length > 0 && ( /* @eligi:bg-bm-warn */
        <div role="status" style={{ marginBottom:14, padding:'9px 12px', borderRadius:radius.sm, background:'rgba(245,158,11,0.08)', border:`1px solid ${brand.functional.warning}`, color:brand.functionalLegacy.amberInk, fontSize:typography.scale.sm, lineHeight:1.45 }}>
          {conflicts.length === 1
            ? `${conflicts[0].clientName} já está marcado nesse horário.`
            : `${conflicts.length} clientes já estão marcados nesse horário.`}{' '}
          O bloqueio não cancela esses agendamentos.
        </div>
      )}
      {/* Motivo */}
      <div>
        <span className="bm-lbl">Motivo (opcional)</span>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Ex: Almoço, reunião, folga..."
          rows={3}
          style={{ width:'100%', padding:'11px 12px', borderRadius:radius.sm, border:`1px solid ${colors.gray.borderMd}`, background:colors.background.surface, color:colors.gray[900], fontSize:typography.scale.base, outline:'none', resize:'none', boxSizing:'border-box', fontFamily:typography.fontFamily, transition:`border-color ${transitions.fast}` }}
          onFocus={e => { e.target.style.borderColor = colors.red.borderHover; e.target.style.boxShadow = `0 0 0 3px ${colors.red.focusRing}` }}
          onBlur={e  => { e.target.style.borderColor = colors.gray.borderMd;   e.target.style.boxShadow = 'none' }}
        />
      </div>
    </MobileSheet>
  )
}