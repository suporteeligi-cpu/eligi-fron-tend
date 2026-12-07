'use client'
// src/app/dashboard/components/PeriodSelector.tsx

import { useState, useEffect, useRef } from 'react'
import { ChevronDown, Calendar, Check } from 'lucide-react'
import { colors, typography, radius } from '@/shared/theme'
import { DashboardPeriod } from '@/features/dashboard/types'
import { periodLabel } from '@/features/dashboard/utils/format'

interface Props {
  value:    DashboardPeriod
  onChange: (v: DashboardPeriod) => void
}

const OPTIONS: DashboardPeriod[] = ['today', '7d', '30d']

export default function PeriodSelector({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} style={{ position: 'relative', fontFamily: typography.fontFamily }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          minHeight: 44,
          padding: '0 14px',
          background: '#fff',
          border: `1px solid ${colors.gray.borderMd}`,
          borderRadius: 12,
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: typography.weight.semibold,
          color: typography.color.primary,
          fontFamily: 'inherit',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <Calendar size={12} color={colors.gray.dimText} strokeWidth={2.2} />
        {periodLabel(value)}
        <ChevronDown size={12} color={colors.gray.dimText} strokeWidth={2.2} />
      </button>

      {open && (
        // @eligi:vg-periodo-menu: abre para a direita, alinhado ao botão (antes saía da tela no celular)
        <div role="listbox" style={{
          position: 'absolute',
          top: 'calc(100% + 6px)',
          left: 0,
          minWidth: '100%',
          width: 'max-content',
          maxWidth: 'calc(100vw - 32px)',
          padding: 4,
          background: '#fff',
          border: `1px solid ${colors.gray.border}`,
          borderRadius: radius.md,
          boxShadow: '0 12px 32px rgba(17,17,20,0.12)',
          zIndex: 100,
        }}>
          {OPTIONS.map(p => (
            <button
              key={p}
              type="button"
              role="option"
              aria-selected={value === p}
              onClick={() => { onChange(p); setOpen(false) }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                width: '100%',
                minHeight: 44,
                padding: '0 12px',
                borderRadius: 8,
                background: value === p ? '#f0f0f3' : 'transparent',
                color: value === p ? '#111114' : typography.color.primary,
                border: 'none',
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: typography.scale.sm,
                fontWeight: typography.weight.semibold,
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {periodLabel(p)}
              {value === p && <Check size={16} color="#111114" strokeWidth={2.4} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
