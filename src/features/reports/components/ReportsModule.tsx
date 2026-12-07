// src/features/reports/components/ReportsModule.tsx
// @eligi:rptf-home - tela de Relatorios, direcao "Perguntas + Instrumento" (dez/2026).
// Topo: periodo e comparacao. Destaque: Quanto entrou? Grade: as outras perguntas.
// Tocar numa pergunta abre a janela com Resumo, Evolucao, Comparar e Detalhe.
// Dados: GET /reports/summary (um pedido por periodo). Os paineis mensais antigos
// continuam no Detalhe de cada pergunta (PainelFull).
'use client'

import { useState } from 'react'
import {
  ChevronLeft, ChevronRight, ChevronDown, ChevronRight as Arrow,
  Wallet, PiggyBank, Users, ShoppingBag, UserX, UserMinus, Link2, Package, type LucideIcon,
} from 'lucide-react'
import EligiClubIcon from '@/app/components/navigation/EligiClubIcon'
import { RQ_CSS } from '../summary/rqStyles'
import { useSummary } from '../summary/useSummary'
import {
  canGoNext, compareText, initialPeriod, lastBucketIndex, rangeTitle, shiftPeriod, toQuery, untilText,
  type Grain, type PeriodState,
} from '../summary/period'
import { buildQuestions, type Question, type QuestionId } from '../summary/questions'
import PeriodSheet from '../summary/PeriodSheet'
import QuestionWindow from '../summary/QuestionWindow'
import HeroChart from '../summary/HeroChart'
import type { SummaryData } from '../summary/types'

export default function ReportsModule() {
  const [period, setPeriod] = useState<PeriodState>(initialPeriod)
  const [nonce, setNonce] = useState(0)
  const [open, setOpen] = useState<QuestionId | null>(null)
  const [picking, setPicking] = useState(false)

  const { data, stale, loading, error } = useSummary(toQuery(period), nonce)
  const shown: SummaryData | null = data ?? stale
  const questions = shown ? buildQuestions(shown) : []
  const hero = questions.find((q) => q.id === 'entrou')
  const rest = questions.filter((q) => q.id !== 'entrou')
  const openQ = questions.find((q) => q.id === open) ?? null

  const until = shown ? untilText(shown.period.until, shown.period.from, shown.period.to) : ''
  const cmp = compareText(period)
  const subtitle = [rangeTitle(period.from, period.to), until].filter(Boolean).join(' · ')
    + (period.compare === 'none' ? ' · sem comparação' : ` ${cmp}${until && period.samePoint ? ', mesmo ponto' : ''}`)
  // @eligi:rptf-leitura - texto do botao de periodo em frase, sem simbolo
  const cmpPhrase = period.compare === 'none'
    ? 'sem comparação'
    : `comparando com ${cmp.replace(/^vs /, '')}${until && period.samePoint ? ', até o mesmo ponto' : ''}`
  const vsName = shown && shown.comparisons[0] ? rangeTitle(shown.comparisons[0].from, shown.comparisons[0].to, true) : null

  function step(dir: -1 | 1) {
    const r = shiftPeriod(period, dir)
    if (r) setPeriod({ ...period, ...r, grain: 'auto' })
  }

  return (
    <div className="rq">
      <style>{RQ_CSS}</style>

      <header className="rq-head">
        <div style={{ minWidth: 0 }}>
          <h1 className="rq-h1">Relatórios</h1>
          <p className="rq-hint">Toque numa pergunta para ver o detalhe.</p>
        </div>
        <div className="rq-per">
          <button type="button" className="rq-ib" aria-label="Período anterior" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="rq-pbtn" onClick={() => setPicking(true)} aria-label="Escolher período e comparação">
            <b>{rangeTitle(period.from, period.to)}{until ? ` · ${until}` : ''}</b>
            <small>
              {cmpPhrase}{' '}<ChevronDown size={12} style={{ verticalAlign: '-2px' }} />
            </small>
          </button>
          <button type="button" className="rq-ib" aria-label="Próximo período" disabled={!canGoNext(period)} onClick={() => step(1)}><ChevronRight size={18} /></button>
        </div>
      </header>

      {!shown && loading && <Skeleton />}

      {!shown && error && (
        <div className="rq-card rq-state" role="alert">
          <h3>{error.code === 'REPORTS_OWNER_ONLY' ? 'Só o dono vê os relatórios' : 'Não deu para carregar'}</h3>
          <p>{error.message}</p>
          {error.code !== 'REPORTS_OWNER_ONLY' && (
            <button type="button" className="rq-btn" onClick={() => setNonce((n) => n + 1)}>Tentar de novo</button>
          )}
        </div>
      )}

      {shown && (
        <div className={loading ? 'rq-loading' : undefined} aria-busy={loading}>
          {hero && <Hero q={hero} data={shown} vsName={vsName} onOpen={() => setOpen('entrou')} />}

          <div className="rq-grid">
            {rest.map((q) => {
              const Icon = ICONS[q.id]
              return (
                <button key={q.id} type="button" className="rq-q" onClick={() => setOpen(q.id)}>
                  <span className="qh">
                    <span className="qi" aria-hidden><Icon size={16} strokeWidth={2} /></span>
                    <span className="qq">{q.q}</span>
                    <Arrow className="qchev" size={18} aria-hidden />
                  </span>
                  <span className={`big rq-num${q.bad ? ' bad' : ''}`} title={q.big}>{q.big}</span>
                  {q.delta && <Pill d={q.delta} vs={vsName} />}
                  <span className="sub">{q.sub}</span>
                  <span className="foot" aria-hidden><span /><b>Ver detalhes <Arrow size={14} /></b></span>
                </button>
              )
            })}
          </div>

          <p className="rq-note">
            Receita já sem notas de crédito. Atendimento conta confirmados e concluídos; faltas e cancelados ficam em “Faltou gente?”.
            “Quem sumiu?” é o retrato de hoje e não muda com o período.
          </p>
        </div>
      )}

      {picking && (
        <PeriodSheet
          value={period}
          onClose={() => setPicking(false)}
          onApply={(p) => { setPeriod(p); setPicking(false) }}
        />
      )}

      {openQ && shown && (
        <QuestionWindow
          q={openQ}
          data={shown}
          title={subtitle}
          onGrain={(g: Grain) => setPeriod({ ...period, grain: g })}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}

// @eligi:rptf-leitura - um icone por pergunta (cinza: o icone so identifica, quem fala e a pilula)
const ICONS: Record<QuestionId, LucideIcon> = {
  entrou: Wallet, sobrou: PiggyBank, equipe: Users, vende: ShoppingBag, faltas: UserX,
  sumidos: UserMinus, online: Link2, clube: EligiClubIcon, estoque: Package,
}

/** Variacao com a referencia escrita: "↑ 12% vs nov 26". */
function Pill({ d, vs }: { d: NonNullable<Question['delta']>; vs: string | null }) {
  return (
    <span className={`rq-pill ${d.tone}`}>
      {d.text}{vs && <small>vs {vs}</small>}
    </span>
  )
}

function Hero({ q, data, vsName, onOpen }: { q: Question; data: SummaryData; vsName: string | null; onOpen: () => void }) {
  const names = [rangeTitle(data.period.from, data.period.to, true), ...data.comparisons.map((c) => rangeTitle(c.from, c.to, true))]
  const s = data.entrou.serie
  return (
    <div
      className="rq-hero" role="button" tabIndex={0} aria-label={`${q.q} ${q.big}${q.cents ?? ''}. Abrir`}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
      style={{ cursor: 'pointer' }}
    >
      <span style={{ minWidth: 0, display: 'block' }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="qq">{q.q}</span>
          <span className="rq-open">Ver detalhes <Arrow size={14} /></span>
        </span>
        <span className="big rq-num" style={{ display: 'block' }}>
          {q.big}<span className="rq-cents">{q.cents}</span>
        </span>
        {q.delta && <span style={{ display: 'block', marginTop: 10 }}><Pill d={q.delta} vs={vsName} /></span>}
        <span className="line" style={{ display: 'block' }}>
          {q.sub}
          {data.entrou.projecao != null && <> · fecha perto de R$ {Math.round(data.entrou.projecao).toLocaleString('pt-BR')}</>}
        </span>
      </span>
      <span className="rq-chart" style={{ display: 'block' }} aria-hidden>
        {s.labels.length > 1 && (
          <HeroChart labels={s.labels} current={s.current} compare={s.compare[0] ?? null}
            cutAt={lastBucketIndex(data.period.from, data.period.until, data.grain)}
            currentName={names[0]} compareName={names[1] ?? null} />
        )}
      </span>
    </div>
  )
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Carregando relatórios">
      <div className="rq-sk" style={{ height: 224, borderRadius: 16 }} />
      <div className="rq-grid">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="rq-sk" style={{ height: 168, borderRadius: 16 }} />)}
      </div>
    </div>
  )
}
