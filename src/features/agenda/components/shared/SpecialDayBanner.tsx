'use client'
// src/features/agenda/components/shared/SpecialDayBanner.tsx
// @eligi:special-day-banner - faixa do topo do dia (direcao C, so informativa).
// Azul: feriado nacional ou ponto facultativo. Ambar: data comemorativa.
// Cor explicita em todo texto: o globals.css pinta `main span/p` de cinza.
import dayjs from 'dayjs'
import { typography } from '@/shared/theme'
import { brand } from '@/shared/brand.generated'
import { getSpecialDay, SPECIAL_DAY_KIND_LABEL } from '../../utils/holidays'

const MONTHS_SHORT = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']

const TONE = {
  info: {
    bg: 'rgba(37,99,235,0.07)', border: 'rgba(37,99,235,0.24)',
    box: brand.functional.info, boxInk: brand.core.white, label: brand.functional.info,
  },
  warning: {
    bg: 'rgba(245,158,11,0.10)', border: 'rgba(245,158,11,0.38)',
    box: brand.functional.warning, boxInk: brand.core.graphite, label: brand.functionalLegacy.amberInk,
  },
} as const

export default function SpecialDayBanner({ date }: { date: string }) {
  const day = getSpecialDay(date)
  if (!day) return null
  const t = TONE[day.kind === 'COMMEMORATIVE' ? 'warning' : 'info']
  const d = dayjs(date)

  return (
    <div role="note" aria-label={`${day.name}, ${SPECIAL_DAY_KIND_LABEL[day.kind].toLowerCase()}`} className="sdb-wrap"
      style={{ display: 'flex', alignItems: 'center', gap: 12, background: t.bg, border: `1px solid ${t.border}`, borderRadius: 14, flexShrink: 0 }}>
      <style>{`
        .sdb-wrap{margin:8px 20px 4px 12px; padding:8px 14px 8px 8px}
        @media (max-width: 767px){ .sdb-wrap{margin:6px 10px 2px; padding:6px 12px 6px 6px} }
      `}</style>
      <div aria-hidden style={{ width: 40, height: 40, borderRadius: 10, background: t.box, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1, flexShrink: 0 }}>
        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.06em', color: t.boxInk }}>{MONTHS_SHORT[d.month()]}</div>
        <div style={{ fontFamily: typography.fontFamilyDisplay, fontSize: 17, fontWeight: 700, color: t.boxInk, marginTop: 2 }}>{d.date()}</div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: typography.fontFamilyDisplay, fontSize: 16, fontWeight: 700, color: brand.core.graphite, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{day.name}</div>
        <div style={{ fontSize: 12, fontWeight: 600, color: t.label, marginTop: 1 }}>{SPECIAL_DAY_KIND_LABEL[day.kind]}</div>
      </div>
    </div>
  )
}
