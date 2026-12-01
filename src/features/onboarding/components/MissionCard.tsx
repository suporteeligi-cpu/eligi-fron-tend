'use client'
// src/features/onboarding/components/MissionCard.tsx
// @eligi:onb-mission — "Missao de lancamento" (direcao C2, dez/2026).
// Aparece no topo do painel enquanto o lojista nao concluiu os dois passos
// que levam ao 1o cliente: preco nos servicos e o 1o agendamento pelo link.
// Le o mesmo checklist do card de prioridades (sem chamada extra) e some
// sozinho quando tudo esta feito, ou quando o dono escolhe ocultar.

import { useCallback, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Check, Copy, MessageCircle, X } from 'lucide-react'
import type { ChecklistItem, OnboardingChecklistState } from '@/features/dashboard/hooks/useOnboardingChecklist'
import { PUBLIC_HOST } from '../onboarding.api'
import { OBX_VARS } from '../obxVars'
import '../onboarding-v2.css'

interface Props {
  checklist: OnboardingChecklistState
  slug: string | null
  businessId: string | null
}

const hiddenKey = (businessId: string) => `eligi:missao-lancamento:oculta:${businessId}`

function readHidden(businessId: string | null): boolean {
  if (!businessId || typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(hiddenKey(businessId)) === '1'
  } catch {
    return false
  }
}

/** Item ausente no checklist (nao se aplica) conta como feito. */
const isDone = (items: ChecklistItem[], key: string): boolean =>
  items.find((i) => i.key === key)?.done ?? true

export default function MissionCard({ checklist, slug, businessId }: Props) {
  const [hidden, setHidden] = useState(() => readHidden(businessId))
  const [copied, setCopied] = useState(false)

  const fullUrl = slug ? `https://${PUBLIC_HOST}/${slug}` : ''

  const handleCopy = useCallback(async () => {
    if (!fullUrl) return
    try {
      await navigator.clipboard.writeText(fullUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // sem clipboard: o link continua visivel para copiar na mao
    }
  }, [fullUrl])

  const handleHide = useCallback(() => {
    setHidden(true)
    if (!businessId) return
    try {
      window.localStorage.setItem(hiddenKey(businessId), '1')
    } catch {
      // storage bloqueado: oculta so nesta visita
    }
  }, [businessId])

  const { data, loaded } = checklist
  if (hidden || !loaded || !data) return null

  const services = data.items.find((i) => i.key === 'services')
  const pricesDone = isDone(data.items, 'services')
  const bookingDone = isDone(data.items, 'online-booking')
  if (pricesDone && bookingDone) return null

  const doneCount = 1 + Number(pricesDone) + Number(bookingDone)
  const pct = Math.round((doneCount / 3) * 100)
  const current: 'prices' | 'booking' = pricesDone ? 'booking' : 'prices'
  const trialDays = data.items.find((i) => i.key === 'subscription' && !i.done)?.meta?.trialDaysLeft

  const priceSubtitle =
    services?.meta?.current !== undefined && services.meta.target !== undefined
      ? `${services.meta.current} de ${services.meta.target} serviços com preço`
      : 'Serviço sem preço aparece como “consulte” no seu link'

  const whatsappHref = fullUrl
    ? `https://wa.me/?text=${encodeURIComponent(`Agora você pode marcar seu horário comigo por aqui: ${fullUrl}`)}`
    : '#'

  return (
    <section className="obx-in obx-scope" aria-labelledby="obx-mission-title"
      style={{ ...OBX_VARS, background: 'var(--obx-soft)', borderRadius: 20, padding: 16, fontFamily: 'var(--obx-font)', color: 'var(--obx-ink)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="obx-label" style={{ flexGrow: 1 }}>Missão de lançamento</span>
        {typeof trialDays === 'number' && (
          <span style={{ minHeight: 26, padding: '0 10px', borderRadius: 13, background: 'var(--obx-card)', border: '1px solid var(--obx-border)',
            display: 'inline-flex', alignItems: 'center', fontSize: 12, fontWeight: 600, color: 'var(--obx-ink2)' }}>
            Teste grátis · <span className="obx-mono" style={{ marginLeft: 4, color: 'var(--obx-ink)' }}>{trialDays} {trialDays === 1 ? 'dia' : 'dias'}</span>
          </span>
        )}
        <button type="button" className="obx-iconbtn" onClick={handleHide} aria-label="Ocultar missão de lançamento" style={{ width: 36, height: 36 }}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 6 }}>
        <div aria-hidden="true" style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 28,
          background: `conic-gradient(var(--obx-track-to) 0% ${pct}%, var(--obx-tint) ${pct}% 100%)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 44, height: 44, borderRadius: 22, background: 'var(--obx-card)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--obx-font-display)', fontWeight: 700, fontSize: 15 }}>{doneCount}/3</span>
        </div>
        <div>
          <h2 id="obx-mission-title" style={{ margin: 0, fontFamily: 'var(--obx-font-display)', fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Falta pouco pro 1º cliente
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--obx-ink2)', lineHeight: 1.4 }}>
            Faça os 3 passos e sua agenda começa a encher sozinha.
          </p>
        </div>
      </div>

      <ol style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <li className="obx-on-row" style={{ borderRadius: 16, padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <DoneDot />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, fontWeight: 600 }}>Agenda criada</span>
            <span style={{ fontSize: 12.5 }}>Horário e serviços já prontos</span>
          </div>
        </li>

        <Step
          n={2}
          done={pricesDone}
          active={current === 'prices'}
          title="Coloque preço nos serviços"
          subtitle={pricesDone ? 'Preços conferidos' : priceSubtitle}
        >
          <Link className="obx-btn" href={services?.href ?? '/dashboard/servicos'} style={{ minHeight: 48, fontSize: 15 }}>
            Ajustar preços
          </Link>
        </Step>

        <Step
          n={3}
          done={bookingDone}
          active={current === 'booking'}
          title="Receba o 1º agendamento pelo link"
          subtitle="Mande no WhatsApp ou ponha na bio do Instagram"
        >
          {fullUrl && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a className="obx-btn" href={whatsappHref} target="_blank" rel="noopener noreferrer" style={{ minHeight: 48, fontSize: 15 }}>
                <MessageCircle size={18} aria-hidden="true" /> Mandar no WhatsApp
              </a>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 6px 6px 12px', borderRadius: 12, background: 'var(--obx-tint)' }}>
                <span className="obx-mono" style={{ fontSize: 12.5, flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {PUBLIC_HOST}/{slug}
                </span>
                <button type="button" className="obx-btn-ghost" onClick={handleCopy} aria-live="polite"
                  style={{ width: 'auto', minHeight: 36, padding: '0 12px', fontSize: 13, borderRadius: 10 }}>
                  {copied ? (<><Check size={14} aria-hidden="true" /> Copiado</>) : (<><Copy size={14} aria-hidden="true" /> Copiar</>)}
                </button>
              </div>
            </div>
          )}
        </Step>
      </ol>
    </section>
  )
}

function DoneDot() {
  return (
    <span aria-hidden="true" style={{ width: 30, height: 30, flexShrink: 0, borderRadius: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(180deg, var(--obx-track-from) 0%, var(--obx-track-to) 100%)' }}>
      <Check size={15} strokeWidth={3} style={{ color: 'var(--obx-card)' }} />
    </span>
  )
}

function Step({ n, done, active, title, subtitle, children }: {
  n: number
  done: boolean
  active: boolean
  title: string
  subtitle: string
  children: ReactNode
}) {
  if (done) {
    return (
      <li className="obx-on-row" style={{ borderRadius: 16, padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
        <DoneDot />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
          <span style={{ fontSize: 12.5 }}>{subtitle}</span>
        </div>
      </li>
    )
  }
  return (
    <li style={{ borderRadius: 16, padding: 12, background: 'var(--obx-card)',
      border: active ? '1.5px solid var(--obx-ink)' : '1.5px solid var(--obx-border)', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span aria-hidden="true" style={{ width: 30, height: 30, flexShrink: 0, borderRadius: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--obx-font-display)', fontWeight: 700, fontSize: 14,
          background: active ? 'var(--obx-ink)' : 'var(--obx-soft)', color: active ? 'var(--obx-card)' : 'var(--obx-ink2)' }}>
          {n}
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>{title}</span>
          <span style={{ fontSize: 12.5, color: 'var(--obx-ink2)' }}>{subtitle}</span>
        </div>
      </div>
      {active && children}
    </li>
  )
}
