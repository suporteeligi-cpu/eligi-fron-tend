'use client'
// src/app/pagar/[token]/PagarView.tsx
// @eligi:pagar-view — o dono ve o plano e o valor (com o cupom ja aplicado), poe o
// CPF/CNPJ, aceita o termo e vai para a fatura do Asaas. Sem login.
// O valor e' calculado no servidor; a tela manda o que mostrou (expectedValue) e,
// se mudou nesse meio tempo, atualiza antes de cobrar.
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

const API = (process.env.NEXT_PUBLIC_API_URL || 'https://api.eligi.com.br').replace(/\/+$/, '')
const SUPPORT_WA = 'https://wa.me/5511918579495'

interface Quote {
  value: number
  regularValue: number
  activeCount: number
  extras: number
  extraPrice: number
  nfseCharged: boolean
  addon: number
  coupon: { code: string } | null
}

interface LinkView {
  status: 'OPEN' | 'PENDING_PAYMENT' | 'ACTIVE' | 'NEEDS_SUPPORT'
  businessName: string
  ownerFirstName: string
  plan: 'AUTONOMO' | 'ESTABELECIMENTO'
  planLabel: string
  expiresAt: string
  quote: Quote | null
  couponExpired: string | null
  invoiceUrl: string | null
  message: string | null
}

interface ApiError {
  code: string
  message: string
}

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string; retry: boolean }
  | { state: 'ready'; view: LinkView }

const ink = '#111114'
const muted = '#57565c'
const faint = '#8b8a90'
const line = 'rgba(17,17,20,.1)'
const okInk = '#0f6e56'
const display = 'var(--font-eligi-display), "Space Grotesk", system-ui, sans-serif'
const sans = 'var(--font-eligi-sans), Inter, system-ui, sans-serif'

function brl(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function ddmm(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' })
}

/** 000.000.000-00 ou 00.000.000/0000-00 enquanto digita. */
function maskDoc(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

async function getJson<T>(path: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; status: number; error: ApiError; data?: unknown }> {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
    const body = (await res.json().catch(() => null)) as { data?: T; error?: ApiError } | null
    if (res.ok && body && 'data' in body) return { ok: true, data: body.data as T }
    return {
      ok: false,
      status: res.status,
      error: body?.error ?? { code: 'UNKNOWN', message: 'Não foi possível abrir o pagamento agora. Tente de novo em instantes.' },
      data: body?.data,
    }
  } catch {
    return { ok: false, status: 0, error: { code: 'NETWORK', message: 'Sem conexão. Confira a internet e tente de novo.' } }
  }
}

async function loadView(token: string): Promise<Load> {
  const r = await getJson<LinkView>(`/public/billing-link/${encodeURIComponent(token)}`)
  if (r.ok) return { state: 'ready', view: r.data }
  return { state: 'error', message: r.error.message, retry: r.status === 0 || r.status >= 500 || r.status === 429 }
}

export default function PagarView() {
  const params = useParams()
  const token = typeof params?.token === 'string' ? params.token : ''

  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [doc, setDoc] = useState('')
  const [terms, setTerms] = useState(false)
  const [paying, setPaying] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const fetchView = useCallback(() => loadView(token).then(setLoad), [token])

  useEffect(() => {
    let alive = true
    loadView(token).then((l) => {
      if (alive) setLoad(l)
    })
    return () => {
      alive = false
    }
  }, [token])

  async function pay(view: LinkView) {
    if (!view.quote) return
    setFormError(null)
    setNotice(null)
    const digits = doc.replace(/\D/g, '')
    if (digits.length !== 11 && digits.length !== 14) {
      setFormError('Informe um CPF (11 números) ou CNPJ (14 números).')
      return
    }
    if (!terms) {
      setFormError('Para continuar, aceite os termos do plano.')
      return
    }
    setPaying(true)
    const r = await getJson<{ status: 'PENDING_PAYMENT' | 'ACTIVE'; invoiceUrl: string | null }>(
      `/public/billing-link/${encodeURIComponent(token)}/pay`,
      { method: 'POST', body: JSON.stringify({ cpfCnpj: digits, acceptedTerms: true, expectedValue: view.quote.value }) },
    )
    if (r.ok) {
      if (r.data.invoiceUrl) {
        window.location.assign(r.data.invoiceUrl)
        return
      }
      setPaying(false)
      await fetchView()
      return
    }
    setPaying(false)
    if (r.error.code === 'VALUE_CHANGED') {
      setNotice('O valor mudou desde que você abriu a página. Confira o novo valor antes de pagar.')
      await fetchView()
      return
    }
    if (r.error.code === 'LINK_PROCESSING' || r.error.code === 'ALREADY_ACTIVE') {
      await fetchView()
      return
    }
    setFormError(r.error.message)
  }

  return (
    <main style={{ minHeight: '100dvh', background: '#faf9f7', fontFamily: sans, color: ink }}>
      <style>{`
        .pg-wrap{max-width:440px;margin:0 auto;padding:24px 20px 32px;display:flex;flex-direction:column;gap:16px;min-height:100dvh;box-sizing:border-box}
        .pg-card{background:#fff;border:1px solid ${line};border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px}
        .pg-btn{height:52px;border-radius:12px;border:0;background:${ink};color:#fff;font:600 16px ${sans};cursor:pointer;width:100%}
        .pg-btn:disabled{opacity:.55;cursor:default}
        .pg-btn:focus-visible,.pg-input:focus-visible,.pg-check:focus-visible,.pg-link:focus-visible{outline:2px solid #dc2626;outline-offset:2px}
        .pg-input{width:100%;box-sizing:border-box;height:48px;border-radius:10px;border:1px solid rgba(17,17,20,.18);padding:0 12px;font:500 16px ${sans};color:${ink};background:#fff}
        .pg-link{color:${ink};text-decoration:underline}
        .pg-skel{background:linear-gradient(90deg,#eeece8,#f6f5f2,#eeece8);background-size:200% 100%;animation:pgs 1.2s infinite;border-radius:10px}
        @keyframes pgs{to{background-position:-200% 0}}
        @media (prefers-reduced-motion:reduce){.pg-skel{animation:none}}
      `}</style>
      <div className="pg-wrap">
        <div style={{ fontFamily: display, fontWeight: 600, fontSize: 20 }}>eligi</div>

        {load.state === 'loading' && (
          <div aria-busy="true" aria-label="Carregando" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pg-skel" style={{ height: 18, width: '40%' }} />
            <div className="pg-skel" style={{ height: 34, width: '85%' }} />
            <div className="pg-skel" style={{ height: 120 }} />
            <div className="pg-skel" style={{ height: 48 }} />
          </div>
        )}

        {load.state === 'error' && (
          <div className="pg-card" role="alert">
            <div style={{ fontFamily: display, fontWeight: 600, fontSize: 20 }}>Não foi possível abrir</div>
            <div style={{ fontSize: 14, color: muted, lineHeight: 1.5 }}>{load.message}</div>
            {load.retry ? (
              <button type="button" className="pg-btn" style={{ marginTop: 8 }} onClick={() => { setLoad({ state: 'loading' }); void fetchView() }}>
                Tentar de novo
              </button>
            ) : (
              <a className="pg-link" href={SUPPORT_WA} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14, marginTop: 4 }}>
                Falar com o Eligi no WhatsApp
              </a>
            )}
          </div>
        )}

        {load.state === 'ready' && <Ready
          view={load.view}
          doc={doc}
          setDoc={setDoc}
          terms={terms}
          setTerms={setTerms}
          paying={paying}
          formError={formError}
          notice={notice}
          onPay={() => void pay(load.view)}
          onRefresh={() => { setLoad({ state: 'loading' }); void fetchView() }}
        />}
      </div>
    </main>
  )
}

function Ready(p: {
  view: LinkView
  doc: string
  setDoc: (v: string) => void
  terms: boolean
  setTerms: (v: boolean) => void
  paying: boolean
  formError: string | null
  notice: string | null
  onPay: () => void
  onRefresh: () => void
}) {
  const { view } = p

  if (view.status === 'ACTIVE') {
    return (
      <div className="pg-card">
        <div style={{ fontSize: 13, color: muted }}>{view.businessName}</div>
        <div style={{ fontFamily: display, fontWeight: 600, fontSize: 24 }}>Assinatura ativa</div>
        <div style={{ fontSize: 14, color: muted, lineHeight: 1.5 }}>Está tudo certo. É só entrar no painel.</div>
        <a className="pg-btn" href="/login" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none', marginTop: 8 }}>Entrar no painel</a>
      </div>
    )
  }

  if (view.status === 'PENDING_PAYMENT') {
    return (
      <div className="pg-card">
        <div style={{ fontSize: 13, color: muted }}>{view.businessName}</div>
        <div style={{ fontFamily: display, fontWeight: 600, fontSize: 24 }}>Falta só pagar a fatura</div>
        <div style={{ fontSize: 14, color: muted, lineHeight: 1.5 }}>
          {view.message ?? 'A assinatura já foi criada. Abra a fatura para pagar por Pix ou boleto.'}
        </div>
        {view.invoiceUrl ? (
          <a className="pg-btn" href={view.invoiceUrl} rel="noreferrer" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none', marginTop: 8 }}>
            Abrir a fatura no Asaas
          </a>
        ) : (
          <button type="button" className="pg-btn" style={{ marginTop: 8 }} onClick={p.onRefresh}>Atualizar</button>
        )}
      </div>
    )
  }

  if (view.status === 'NEEDS_SUPPORT' || !view.quote) {
    return (
      <div className="pg-card" role="alert">
        <div style={{ fontSize: 13, color: muted }}>{view.businessName}</div>
        <div style={{ fontFamily: display, fontWeight: 600, fontSize: 22 }}>Precisamos de um ajuste</div>
        <div style={{ fontSize: 14, color: muted, lineHeight: 1.5 }}>{view.message ?? 'Fale com o Eligi pelo WhatsApp.'}</div>
        <a className="pg-link" href={SUPPORT_WA} target="_blank" rel="noopener noreferrer" style={{ fontSize: 14 }}>Falar com o Eligi no WhatsApp</a>
      </div>
    )
  }

  const q = view.quote
  const desconto = q.regularValue > q.value + 0.004
  const inclusos =
    view.plan === 'AUTONOMO'
      ? 'Agenda de 1 profissional'
      : q.extras > 0
        ? `3 profissionais inclusos + ${q.extras} ${q.extras === 1 ? 'extra' : 'extras'} (${brl(q.extraPrice)} cada)`
        : '3 profissionais inclusos'
  const docDigits = p.doc.replace(/\D/g, '').length
  const pronto = (docDigits === 11 || docDigits === 14) && p.terms && !p.paying

  return (
    <>
      <div>
        <div style={{ fontSize: 13, color: muted }}>{view.businessName}</div>
        <h1 style={{ margin: '2px 0 0', fontFamily: display, fontWeight: 600, fontSize: 28, letterSpacing: '-.02em', lineHeight: 1.1 }}>
          Ative seu plano {view.planLabel}
        </h1>
      </div>

      {view.couponExpired && (
        <div role="status" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.45 }}>
          O cupom {view.couponExpired} venceu antes do pagamento. O valor abaixo é o preço normal.
        </div>
      )}
      {p.notice && (
        <div role="status" style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', borderRadius: 12, padding: '10px 12px', fontSize: 13.5, lineHeight: 1.45 }}>
          {p.notice}
        </div>
      )}

      <div className="pg-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, color: muted }}>Por mês</span>
          <span>
            {desconto && <s style={{ color: faint, fontSize: 14, marginRight: 6 }}>{brl(q.regularValue)}</s>}
            <b style={{ fontFamily: display, fontSize: 30, fontVariantNumeric: 'tabular-nums' }}>{brl(q.value)}</b>
          </span>
        </div>
        {q.coupon && desconto && (
          <div style={{ fontSize: 13, color: okInk, fontWeight: 600 }}>Cupom {q.coupon.code} aplicado · vale enquanto a assinatura estiver ativa</div>
        )}
        <div style={{ height: 1, background: 'rgba(17,17,20,.08)' }} />
        <div style={{ fontSize: 13, color: muted, lineHeight: 1.5 }}>
          {inclusos}
          {q.nfseCharged ? ` · Notas Fiscais (${brl(q.addon)})` : ''} · Pix ou boleto · cancele quando quiser. A primeira cobrança vence hoje.
        </div>
      </div>

      <div>
        <label htmlFor="pg-doc" style={{ fontSize: 13, fontWeight: 500, display: 'block', marginBottom: 6 }}>CPF ou CNPJ de quem paga</label>
        <input
          id="pg-doc"
          className="pg-input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          value={p.doc}
          onChange={(e) => p.setDoc(maskDoc(e.target.value))}
          aria-invalid={!!p.formError && docDigits !== 11 && docDigits !== 14}
          aria-describedby={p.formError ? 'pg-err' : undefined}
        />
      </div>

      <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13.5, lineHeight: 1.45, cursor: 'pointer' }}>
        <input
          type="checkbox"
          className="pg-check"
          checked={p.terms}
          onChange={(e) => p.setTerms(e.target.checked)}
          style={{ width: 22, height: 22, margin: 0, flexShrink: 0, accentColor: ink }}
        />
        <span>
          Li e aceito os{' '}
          <a className="pg-link" href="/termos-plano" target="_blank" rel="noopener noreferrer">termos do plano</a> e a{' '}
          <a className="pg-link" href="/privacidade" target="_blank" rel="noopener noreferrer">política de privacidade</a>.
        </span>
      </label>

      {p.formError && (
        <div id="pg-err" role="alert" style={{ fontSize: 13.5, color: '#b91c1c', lineHeight: 1.45 }}>{p.formError}</div>
      )}

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button type="button" className="pg-btn" disabled={!pronto} onClick={p.onPay} aria-busy={p.paying}>
          {p.paying ? 'Abrindo o pagamento…' : `Pagar ${brl(q.value)} no Asaas`}
        </button>
        <div style={{ fontSize: 12, color: muted, textAlign: 'center', lineHeight: 1.45 }}>
          Você vai para a página segura do Asaas, que processa os pagamentos do Eligi. Link válido até {ddmm(view.expiresAt)}.
        </div>
      </div>
    </>
  )
}
