// src/features/reports/summary/PeriodSheet.tsx
// @eligi:rptf-periodsheet - escolher periodo e comparacao. Trabalha num rascunho:
// so vale ao tocar em Aplicar.
'use client'

import { useState } from 'react'
import dayjs from 'dayjs'
import { ChevronLeft, ChevronRight, CalendarRange } from 'lucide-react'
import CalendarPicker from '@/shared/components/CalendarPicker'
import { useIsMobile } from '@/hooks/useIsMobile'
import { MOBILE_BP } from '../constants'
import RqWindow from './RqWindow'
import {
  GRAN_LABEL, TODAY, canGoNext, compareText, customOverlaps, daysOf, presetRange, rangeTitle, shiftPeriod, shortcut,
  type CompareMode, type Gran, type PeriodState,
} from './period'

interface Props {
  value: PeriodState
  onApply: (p: PeriodState) => void
  onClose: () => void
}

const GRANS: Gran[] = ['day', 'week', 'month', 'year', 'free']
const SHORTCUTS: { id: Parameters<typeof shortcut>[0]; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: 'week', label: 'Esta semana' },
  { id: 'month', label: 'Este mês' },
  { id: 'last30', label: 'Últimos 30 dias' },
  { id: 'last12', label: 'Últimos 12 meses' },
]

export default function PeriodSheet({ value, onApply, onClose }: Props) {
  const isMobile = useIsMobile(MOBILE_BP + 1)
  const [p, setP] = useState<PeriodState>(value)
  const [cal, setCal] = useState<null | 'period' | 'compare'>(null)

  const set = (patch: Partial<PeriodState>) => setP((x) => ({ ...x, ...patch, grain: patch.from || patch.to ? 'auto' : x.grain }))

  function pickGran(g: Gran) {
    if (g === 'free') { set({ gran: 'free' }); setCal('period'); return }
    // ancora no fim do periodo atual (ou hoje, se o fim for no futuro)
    const anchor = p.to > TODAY ? TODAY : p.to
    set({ gran: g, ...presetRange(g, anchor) })
  }

  function step(dir: -1 | 1) {
    const r = shiftPeriod(p, dir)
    if (r) set(r)
  }

  const prevLabel =
    p.gran === 'year' ? 'Ano anterior'
      : p.gran === 'month' ? 'Mês anterior'
        : p.gran === 'week' ? 'Semana anterior'
          : p.gran === 'day' ? 'Dia anterior' : 'Período anterior'
  const year = Number(p.from.slice(0, 4))
  const OPTS: { id: CompareMode; label: string; sub: string }[] = [
    { id: 'previous', label: prevLabel, sub: compareText({ ...p, compare: 'previous' }).replace('vs ', '') },
    { id: 'lastYear', label: 'Mesmo período do ano passado', sub: rangeTitle(dayjs(p.from).subtract(1, 'year').format('YYYY-MM-DD'), dayjs(p.to).subtract(1, 'year').format('YYYY-MM-DD')) },
    { id: 'years', label: 'Vários anos lado a lado', sub: Array.from({ length: p.years }, (_, i) => String(year - i - 1)).join(' · ') },
    { id: 'custom', label: 'Escolher outro período', sub: p.cmpFrom && p.cmpTo ? rangeTitle(p.cmpFrom, p.cmpTo) : 'qualquer data do histórico' },
    { id: 'none', label: 'Sem comparação', sub: 'só os números do período' },
  ]

  const overlap = p.compare === 'custom' && customOverlaps(p)
  const missingCustom = p.compare === 'custom' && (!p.cmpFrom || !p.cmpTo)
  const tooLong = daysOf(p.from, p.to) > 1096
  const canApply = !overlap && !missingCustom && !tooLong && p.from <= TODAY
  const running = p.to >= TODAY

  return (
    <RqWindow
      title="Período"
      subtitle={`${rangeTitle(p.from, p.to)} ${compareText(p)}`}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="rq-btn2" onClick={onClose}>Cancelar</button>
          <button type="button" className="rq-btn" disabled={!canApply} onClick={() => onApply(p)}>Aplicar</button>
        </>
      }
    >
      <div className="rqw-chips" role="group" aria-label="Tipo de período">
        {GRANS.map((g) => (
          <button key={g} type="button" className="rqw-chip" aria-pressed={p.gran === g} onClick={() => pickGran(g)}>
            {GRAN_LABEL[g]}
          </button>
        ))}
      </div>

      <div className="rqw-nav">
        <button type="button" className="rq-ib" aria-label="Período anterior" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="mid" style={{ border: 0, background: 'none', minHeight: 44 }} onClick={() => setCal('period')}>
          <b>{rangeTitle(p.from, p.to)}</b>
          <small>{daysOf(p.from, p.to)} dia{daysOf(p.from, p.to) === 1 ? '' : 's'}{running ? ' · em andamento' : ''} · tocar para escolher datas</small>
        </button>
        <button type="button" className="rq-ib" aria-label="Próximo período" disabled={!canGoNext(p)} onClick={() => step(1)}><ChevronRight size={18} /></button>
      </div>
      {tooLong && <div className="rqw-err">O período pode ter no máximo 3 anos.</div>}

      <div className="rqw-chips" style={{ marginTop: 10 }} role="group" aria-label="Atalhos">
        {SHORTCUTS.map((s) => (
          <button key={s.id} type="button" className="rqw-chip" onClick={() => set(shortcut(s.id))}>{s.label}</button>
        ))}
      </div>

      <div className="rqw-sec">Comparar com</div>
      <div className="rqw-rows" role="radiogroup" aria-label="Comparar com">
        {OPTS.map((o) => (
          <div key={o.id} className="rqw-optw">
            <button
              type="button" role="radio" className="rqw-opt" aria-checked={p.compare === o.id}
              onClick={() => { set({ compare: o.id }); if (o.id === 'custom' && !p.cmpFrom) setCal('compare') }}
            >
              <span className="rd" aria-hidden />
              <span style={{ minWidth: 0, flex: 1 }}>
                <b>{o.label}</b>
                <small>{o.sub}</small>
              </span>
            </button>
            {o.id === 'years' && p.compare === 'years' && (
              <span className="rqw-stp">
                <button type="button" aria-label="Menos anos" disabled={p.years <= 1} onClick={() => set({ years: p.years - 1 })}>−</button>
                <span className="rq-num" style={{ minWidth: 14, textAlign: 'center' }}>{p.years}</span>
                <button type="button" aria-label="Mais anos" disabled={p.years >= 4} onClick={() => set({ years: p.years + 1 })}>+</button>
              </span>
            )}
            {o.id === 'custom' && p.compare === 'custom' && (
              <span className="rqw-stp">
                <button type="button" aria-label="Escolher datas da comparação" onClick={() => setCal('compare')}><CalendarRange size={16} /></button>
              </span>
            )}
          </div>
        ))}
      </div>
      {overlap && <div className="rqw-err">O período de comparação não pode encostar no período escolhido.</div>}

      {p.compare !== 'none' && (
        <button type="button" className="rqw-sw" role="switch" aria-checked={p.samePoint} onClick={() => set({ samePoint: !p.samePoint })}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>Comparar até o mesmo ponto</b>
            <small>
              {running
                ? 'O período ainda não acabou: a comparação também para no mesmo dia e hora, para ser justa.'
                : 'Só muda algo quando o período ainda está em andamento.'}
            </small>
          </span>
          <span className="rqw-tg" data-on={p.samePoint} aria-hidden />
        </button>
      )}

      {cal && (
        <CalendarPicker
          mode="range"
          date={dayjs(cal === 'period' ? p.from : (p.cmpFrom || p.from))}
          isMobile={isMobile}
          maxDate={dayjs(TODAY)}
          rangeStart={cal === 'period' ? dayjs(p.from) : (p.cmpFrom ? dayjs(p.cmpFrom) : null)}
          rangeEnd={cal === 'period' ? dayjs(p.to) : (p.cmpTo ? dayjs(p.cmpTo) : null)}
          onSelect={() => {}}
          onClose={() => setCal(null)}
          onApplyRange={(a, b) => {
            const from = a.format('YYYY-MM-DD'), to = b.format('YYYY-MM-DD')
            if (cal === 'period') set({ gran: 'free', from, to })
            else set({ compare: 'custom', cmpFrom: from, cmpTo: to })
            setCal(null)
          }}
        />
      )}
    </RqWindow>
  )
}
