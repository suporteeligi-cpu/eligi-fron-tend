'use client'
// src/app/bem-vindo/page.tsx
// @eligi:onb-v2-welcome — "Sua agenda está no ar" (dez/2026).
// Dois caminhos chegam aqui:
//   - fim do onboarding curto (/onboarding)
//   - Raio-X (/comece): o painel recebe ?welcome=express&loss=N e redireciona
//     pra ca com ?origem=raiox&perda=N. Antes esse parametro era ignorado e
//     quem vinha do anuncio caia no painel sem boas-vindas (bug F2).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Copy, MessageCircle, ArrowRight } from 'lucide-react'
import { getMe } from '@/lib/auth.api'
import { PUBLIC_HOST } from '@/features/onboarding/onboarding.api'
import { OBX_VARS } from '@/features/onboarding/obxVars'
import '@/features/onboarding/onboarding-v2.css'

interface WelcomeState {
  firstName: string
  slug: string
  fromRaioX: boolean
  /** Perda mensal estimada no Raio-X (reais inteiros), quando veio de la. */
  loss: number | null
}

function parseLoss(raw: string | null): number | null {
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 && n < 10_000_000 ? Math.round(n) : null
}

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export default function WelcomePage() {
  const router = useRouter()
  const [state, setState] = useState<WelcomeState | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    async function run() {
      try {
        const me = await getMe()
        if (!alive) return
        if (me.role !== 'BUSINESS_OWNER' || !me.businessSlug) {
          router.replace('/dashboard')
          return
        }
        if (!me.onboardingDone) {
          router.replace('/onboarding')
          return
        }
        const params = new URLSearchParams(window.location.search)
        setState({
          firstName: (me.name ?? '').trim().split(/\s+/)[0] ?? '',
          slug: me.businessSlug,
          fromRaioX: params.get('origem') === 'raiox',
          loss: parseLoss(params.get('perda')),
        })
      } catch {
        if (alive) router.replace('/login')
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [router])

  const fullUrl = state ? `https://${PUBLIC_HOST}/${state.slug}` : ''

  const handleCopy = useCallback(async () => {
    if (!fullUrl) return
    try {
      await navigator.clipboard.writeText(fullUrl)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // sem permissao de clipboard: o link continua visivel para copiar na mao
    }
  }, [fullUrl])

  const whatsappHref = fullUrl
    ? `https://wa.me/?text=${encodeURIComponent(`Agora você pode marcar seu horário comigo por aqui: ${fullUrl}`)}`
    : '#'

  if (!state) {
    return (
      <div className="obx-root" style={{ ...OBX_VARS, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span role="status" aria-label="Carregando" className="obx-spin"
          style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid var(--obx-border)', borderTopColor: 'var(--obx-ink)' }} />
      </div>
    )
  }

  const ready = [
    'Horário de segunda a sábado, das 9h às 19h',
    'Serviços do seu segmento, prontos pra você pôr o preço',
    `${PUBLIC_HOST}/${state.slug}`,
  ]

  return (
    <main className="obx-root" style={OBX_VARS}>
      <div className="obx-shell">
        <header style={{ height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span className="obx-wordmark">eligi</span>
        </header>

        <div className="obx-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 20 }}>
          <div aria-hidden="true" style={{ width: 160, height: 160, borderRadius: 80, background: 'var(--obx-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: 118, height: 118, borderRadius: 59, background: 'var(--obx-tint)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 78, height: 78, borderRadius: 39, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'linear-gradient(180deg, var(--obx-track-from) 0%, var(--obx-track-to) 100%)', boxShadow: '0 10px 24px rgba(22,163,74,0.28)' }}>
                <Check size={38} strokeWidth={2.6} style={{ color: 'var(--obx-card)' }} />
              </div>
            </div>
          </div>

          <h1 className="obx-title" style={{ marginTop: 22, textAlign: 'center' }}>
            {state.firstName ? `Pronto, ${state.firstName}. ` : ''}Sua agenda está no ar.
          </h1>
          <p className="obx-sub" style={{ textAlign: 'center', maxWidth: 320 }}>
            Quem abrir o seu link já consegue marcar horário com você.
          </p>
        </div>

        {state.fromRaioX && state.loss !== null && (
          <section className="obx-in" style={{ marginTop: 20, borderRadius: 20, background: 'var(--obx-tint)', padding: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 13, color: 'var(--obx-ink2)' }}>No Raio-X você estimou perder por mês com faltas</span>
            <span style={{ fontFamily: 'var(--obx-font-display)', fontWeight: 700, fontSize: 38, letterSpacing: '-0.03em', lineHeight: 1 }}>{brl(state.loss)}</span>
            <span style={{ fontSize: 13.5, lineHeight: 1.45 }}>
              Com o cliente marcando sozinho pelo link, cada horário fica registrado na sua agenda. Esse é o primeiro passo pra esse número cair.
            </span>
          </section>
        )}

        <section style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 8 }} aria-label="O que já deixamos pronto">
          <span className="obx-label">O que já deixamos pronto</span>
          {ready.map((item, i) => (
            <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 14, background: 'var(--obx-card)', border: '1px solid var(--obx-border)' }}>
              <span aria-hidden="true" style={{ width: 26, height: 26, flexShrink: 0, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'linear-gradient(180deg, var(--obx-track-from) 0%, var(--obx-track-to) 100%)' }}>
                <Check size={13} strokeWidth={3.2} style={{ color: 'var(--obx-card)' }} />
              </span>
              <span className={i === 2 ? 'obx-mono' : undefined} style={{ fontSize: i === 2 ? 13 : 14.5, minWidth: 0, overflowWrap: 'anywhere' }}>{item}</span>
            </div>
          ))}
        </section>

        <div style={{ flexGrow: 1, minHeight: 24 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <a className="obx-btn" href={whatsappHref} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={20} aria-hidden="true" /> Mandar o link no WhatsApp
          </a>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <button type="button" className="obx-btn-ghost" onClick={handleCopy} aria-live="polite">
              {copied ? (<><Check size={16} aria-hidden="true" /> Copiado</>) : (<><Copy size={16} aria-hidden="true" /> Copiar link</>)}
            </button>
            <Link className="obx-btn-ghost" href="/dashboard">
              Ir pro painel <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
