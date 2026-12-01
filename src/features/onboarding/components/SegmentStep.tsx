'use client'
// src/features/onboarding/components/SegmentStep.tsx
// @eligi:onb-step-segment — tela 1 do onboarding curto: o que a pessoa faz.
// Grupos de segmentos + busca sem acento. Escolher marca o chip (verde) e
// libera o "Continuar".

import { useMemo, useState } from 'react'
import { Search, Check, ArrowRight, LogOut } from 'lucide-react'
import { SEGMENT_GROUPS, SEGMENT_CHOICE_LABEL, searchSegments, type Segment, type SegmentOption } from '../segments'

interface Props {
  value: Segment | null
  onChange: (segment: Segment) => void
  onContinue: () => void
  onLogout: () => void
}

function Chip({ option, selected, onPick }: { option: SegmentOption; selected: boolean; onPick: (s: Segment) => void }) {
  return (
    <button type="button" className="obx-chip" aria-pressed={selected} onClick={() => onPick(option.value)}>
      {selected && <Check size={14} strokeWidth={3} aria-hidden="true" />}
      {option.label}
    </button>
  )
}

export default function SegmentStep({ value, onChange, onContinue, onLogout }: Props) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchSegments(query), [query])

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
        <span className="obx-wordmark">eligi</span>
        <span className="obx-mono" style={{ fontSize: 12, color: 'var(--obx-ink2)' }}>1 de 2</span>
      </header>
      <div className="obx-progress" aria-hidden="true">
        <span data-on="true" />
        <span />
      </div>

      <div className="obx-in" style={{ marginTop: 22 }}>
        <h1 className="obx-title">O que você faz?</h1>
        <p className="obx-sub">Com isso a gente já monta os serviços certos pra você.</p>
      </div>

      <label className="obx-search" style={{ marginTop: 16 }}>
        <Search size={18} aria-hidden="true" color="currentColor" style={{ color: 'var(--obx-ink2)', flexShrink: 0 }} />
        <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Buscar tipo de negócio</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: podologia, tatuagem, pilates…"
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 18, paddingBottom: 110 }}>
        {results ? (
          results.length > 0 ? (
            <div className="obx-chips">
              {results.map((o) => (
                <Chip key={o.value} option={o} selected={value === o.value} onPick={onChange} />
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--obx-ink2)' }}>
                Não achamos “{query.trim()}”. Pode seguir com “Outro tipo”: os serviços você ajusta depois.
              </p>
              <div className="obx-chips">
                <Chip option={{ value: 'STUDIO', label: 'Outro tipo', keywords: [] }} selected={value === 'STUDIO'} onPick={onChange} />
              </div>
            </div>
          )
        ) : (
          SEGMENT_GROUPS.map((group) => (
            <section key={group.title} style={{ display: 'flex', flexDirection: 'column', gap: 8 }} aria-label={group.title}>
              <span className="obx-label">{group.title}</span>
              <div className="obx-chips">
                {group.items.map((o) => (
                  <Chip key={o.value} option={o} selected={value === o.value} onPick={onChange} />
                ))}
              </div>
            </section>
          ))
        )}

        <button type="button" className="obx-link" onClick={onLogout}
          style={{ alignSelf: 'center', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--obx-ink2)', textDecoration: 'none', minHeight: 44 }}>
          <LogOut size={14} aria-hidden="true" /> Sair da conta
        </button>
      </div>

      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '28px 20px max(20px, env(safe-area-inset-bottom))',
        background: 'linear-gradient(180deg, transparent 0%, var(--obx-page) 34%)' }}>
        <div style={{ maxWidth: 420, margin: '0 auto' }}>
          <button type="button" className="obx-btn" disabled={!value} onClick={onContinue}>
            {value ? `Continuar com ${SEGMENT_CHOICE_LABEL[value]}` : 'Escolha uma opção'}
            {value && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </>
  )
}
