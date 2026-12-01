'use client'
// src/features/onboarding/components/NameStep.tsx
// @eligi:onb-step-name — tela 2 do onboarding curto: nome + link ao vivo,
// "Tenho equipe" e aceite dos termos. A previa do topo mostra o cartao do
// link publico se montando enquanto a pessoa digita.

import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Loader2, Sparkles } from 'lucide-react'
import LegalModal from '@/shared/legal/LegalModal'
import { SEGMENT_CHOICE_LABEL, type Segment } from '../segments'
import { fetchSlugPreview, PUBLIC_HOST, type SlugPreview } from '../onboarding.api'

type LegalKind = 'termos' | 'privacidade' | 'termos-plano'

interface Props {
  segment: Segment
  name: string
  hasTeam: boolean
  submitting: boolean
  error: string | null
  onName: (name: string) => void
  onTeam: (hasTeam: boolean) => void
  onBack: () => void
  onSubmit: () => void
}

type PreviewState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ok'; data: SlugPreview }
  | { kind: 'error' }

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'E'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : ''
  return (first + last).toUpperCase()
}

export default function NameStep({ segment, name, hasTeam, submitting, error, onName, onTeam, onBack, onSubmit }: Props) {
  const [accepted, setAccepted] = useState(false)
  const [legal, setLegal] = useState<LegalKind | null>(null)
  const [preview, setPreview] = useState<PreviewState>({ kind: 'idle' })
  const trimmed = name.trim()
  const segLabel = segment === 'STUDIO' ? 'Studio' : SEGMENT_CHOICE_LABEL[segment]
  const presetNote = segment === 'STUDIO'
    ? 'Um serviço básico já entra pronto'
    : `Serviços de ${segLabel.toLowerCase()} já entram prontos`
  const canSubmit = trimmed.length >= 2 && accepted && !submitting

  // Previa do link com debounce. setState so dentro dos callbacks (nada
  // sincrono no efeito) e a resposta antiga e cancelada pela nova.
  useEffect(() => {
    if (trimmed.length < 2) return
    const ctrl = new AbortController()
    const t = window.setTimeout(() => {
      setPreview({ kind: 'loading' })
      fetchSlugPreview(trimmed, ctrl.signal)
        .then((data) => setPreview({ kind: 'ok', data }))
        .catch(() => {
          if (!ctrl.signal.aborted) setPreview({ kind: 'error' })
        })
    }, 400)
    return () => {
      window.clearTimeout(t)
      ctrl.abort()
    }
  }, [trimmed])

  const showPreview = trimmed.length >= 2 ? preview : ({ kind: 'idle' } as PreviewState)

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
        <button type="button" className="obx-iconbtn" onClick={onBack} aria-label="Voltar para o tipo de negócio" style={{ justifyContent: 'flex-start' }}>
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <span className="obx-wordmark">eligi</span>
        <span className="obx-mono" style={{ fontSize: 12, color: 'var(--obx-ink2)', width: 44, textAlign: 'right' }}>2 de 2</span>
      </header>
      <div className="obx-progress" aria-hidden="true">
        <span data-on="true" />
        <span data-on="true" />
      </div>

      {/* Previa do link publico */}
      <div className="obx-card obx-in" style={{ marginTop: 16, overflow: 'hidden', boxShadow: '0 10px 30px rgba(17,17,20,0.08)' }} aria-hidden="true">
        <div style={{ height: 84, position: 'relative', background: 'linear-gradient(135deg, var(--obx-soft) 0%, var(--obx-tint) 100%)' }}>
          <span style={{ position: 'absolute', left: 16, bottom: -24, width: 56, height: 56, borderRadius: 16, border: '4px solid var(--obx-card)',
            background: 'var(--obx-ink)', color: 'var(--obx-card)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--obx-font-display)', fontWeight: 700, fontSize: 20 }}>
            {initials(trimmed)}
          </span>
        </div>
        <div style={{ padding: '32px 16px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontFamily: 'var(--obx-font-display)', fontWeight: 700, fontSize: 21, letterSpacing: '-0.02em', minHeight: 26 }}>
            {trimmed || 'Seu negócio'}
          </span>
          <span style={{ fontSize: 13, color: 'var(--obx-ink2)' }}>{segLabel}</span>
          <span style={{ marginTop: 10, alignSelf: 'flex-start', minHeight: 30, padding: '0 12px', borderRadius: 15, border: '1.5px dashed var(--obx-border-strong)',
            fontSize: 12.5, color: 'var(--obx-ink2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} aria-hidden="true" /> {presetNote}
          </span>
        </div>
      </div>

      <div className="obx-sheet">
        <h1 className="obx-title" style={{ fontSize: 26 }}>Como se chama seu negócio?</h1>
        <p className="obx-sub" style={{ marginBottom: 16 }}>É assim que seus clientes vão te achar.</p>

        <label htmlFor="obx-name" style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Nome do negócio</label>
        <input
          id="obx-name"
          className="obx-input"
          value={name}
          onChange={(e) => onName(e.target.value)}
          maxLength={80}
          autoComplete="organization"
          placeholder={`Ex.: ${segLabel} da Ana`}
          aria-describedby="obx-link"
        />
        <div id="obx-link" aria-live="polite" style={{ marginTop: 8, minHeight: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px', borderRadius: 12,
          background: showPreview.kind === 'ok' ? 'var(--obx-on-from)' : 'var(--obx-soft)' }}>
          {showPreview.kind === 'loading' && <Loader2 size={15} className="obx-spin" aria-hidden="true" />}
          {showPreview.kind === 'ok' && <Check size={15} strokeWidth={3} aria-hidden="true" style={{ color: 'var(--obx-on-ink)' }} />}
          <span className="obx-mono" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {PUBLIC_HOST}/{showPreview.kind === 'ok' ? showPreview.data.slug : '…'}
          </span>
          {showPreview.kind === 'ok' && (
            <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 600, color: 'var(--obx-on-ink)', whiteSpace: 'nowrap' }}>
              {showPreview.data.adjusted ? 'esse já existia' : 'livre'}
            </span>
          )}
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 14px', borderRadius: 16, background: 'var(--obx-page)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span id="obx-team-label" style={{ fontSize: 15, fontWeight: 600 }}>Tenho equipe</span>
            <span style={{ fontSize: 12.5, color: 'var(--obx-ink2)' }}>Cada profissional ganha a própria coluna na agenda</span>
          </div>
          <button type="button" role="switch" className="obx-switch" aria-checked={hasTeam} aria-labelledby="obx-team-label" onClick={() => onTeam(!hasTeam)}>
            <span />
          </button>
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, lineHeight: 1.5, color: 'var(--obx-ink2)' }}>
          <input id="obx-terms" type="checkbox" className="obx-check" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          <span>
            <label htmlFor="obx-terms">Li e aceito os </label>
            <button type="button" className="obx-link" onClick={() => setLegal('termos')}>Termos de Uso</button>, a{' '}
            <button type="button" className="obx-link" onClick={() => setLegal('privacidade')}>Política de Privacidade</button> e os{' '}
            <button type="button" className="obx-link" onClick={() => setLegal('termos-plano')}>Termos de Planos</button>.
            {' '}Começa com 7 dias grátis, sem cartão.
          </span>
        </div>

        {error && <p className="obx-error" role="alert">{error}</p>}

        <div style={{ flexGrow: 1, minHeight: 20 }} />
        <button type="button" className="obx-btn" disabled={!canSubmit} onClick={onSubmit}>
          {submitting ? (<><Loader2 size={18} className="obx-spin" aria-hidden="true" /> Montando sua agenda…</>) : 'Criar minha agenda'}
        </button>
      </div>

      {legal && <LegalModal kind={legal} onClose={() => setLegal(null)} />}
    </>
  )
}
