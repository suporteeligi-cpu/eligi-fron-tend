'use client'
// @eligi:fis-central-v2 — central de Notas Fiscais, direção B com a lista da A
// (canvas "Eligi · Notas Fiscais — 3 direções", dez/2026). O mês manda na tela:
// destaque, "precisa de você" e lista seguem o mesmo mês.

import { useState } from 'react'
import { ChevronLeft, ChevronRight, FileDown, Settings2 } from 'lucide-react'
import type { FiscalOverview, FiscalStatus } from '../types'
import { useEmissionState } from '../hooks/useEmissionState'
import { useFiscalSummary } from '../hooks/useFiscalSummary'
import { btnLight, fill, font, ink } from '../ui'
import NfseMasterSwitch from './NfseMasterSwitch'
import FiscalIdCard from './FiscalIdCard'
import FiscalCharts from './FiscalCharts'
import FiscalInsights from './FiscalInsights'
import NotesList from './NotesList'
import FiscalSetup from './FiscalSetup'
import DasCard from './DasCard'
import RelatorioModal from './RelatorioModal'
import MonthHero from './MonthHero'
import AttentionCard from './AttentionCard'

const STATUS_LABEL: Record<FiscalStatus, string> = {
  INCOMPLETE: 'Configuração incompleta',
  READY_TO_TEST: 'Pronta para emitir',
  ACTIVE: 'Emissão ativa',
  BLOCKED: 'Certificado vencido',
}

/** Mês de hoje em São Paulo, lido uma vez ao carregar o módulo (nunca no render). */
const THIS_MONTH = (() => {
  const local = new Date(Date.now() - 3 * 3_600_000)
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`
})()

const MONTH_LABEL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function shiftMonth(month: string, delta: number): string {
  const y = Number(month.slice(0, 4))
  const m = Number(month.slice(5, 7)) - 1 + delta
  const d = new Date(Date.UTC(y, m, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

interface Props {
  overview: FiscalOverview
  onChanged: () => void
}

export default function FiscalCentral({ overview, onChanged }: Props) {
  const profile = overview.profile
  const status: FiscalStatus = profile?.status ?? 'INCOMPLETE'
  const { state: emissionState, refetch: refetchEmission } = useEmissionState()
  const [month, setMonth] = useState(THIS_MONTH)
  const [refreshKey, setRefreshKey] = useState(0)
  const year = Number(month.slice(0, 4))
  const { summary, loading: summaryLoading, error: summaryError } = useFiscalSummary(year, refreshKey)
  const [showSetup, setShowSetup] = useState(status === 'INCOMPLETE')
  const [showYear, setShowYear] = useState(false)
  const [relatorio, setRelatorio] = useState(false)

  const bump = () => setRefreshKey((k) => k + 1)
  const label = `${MONTH_LABEL[Number(month.slice(5, 7)) - 1]} ${year}`
  const canNext = month < THIS_MONTH

  return (
    <div className="fc-root">
      <style>{`
/* @eligi:fis-main-span — globals.css pinta "main span" de cinza; aqui o span herda a cor do pai */
.fc-root{color:#111114}
.fc-root span{color:inherit}
.fc-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.fc-step{display:flex;align-items:center;gap:6px}
.fc-step button{width:44px;height:44px;border-radius:12px;border:1px solid ${fill.lineStrong};background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#111114}
.fc-step button:disabled{opacity:.35;cursor:default}
.fc-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;margin-bottom:16px;align-items:start}
.fc-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.fc-side > div{margin-bottom:0!important}
.fh-top{display:flex;justify-content:space-between;gap:18px;align-items:flex-start}
.fh-big{font-size:52px}
.fh-kpis{display:flex;gap:22px;text-align:right}
.fc-acc{width:100%;min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:10px;border:none;background:transparent;padding:0;cursor:pointer;font-family:inherit}
@media (max-width:900px){
  .fc-grid{grid-template-columns:minmax(0,1fr)}
}
@media (max-width:560px){
  .fh-top{flex-direction:column;gap:12px}
  .fh-big{font-size:38px}
  .fh-kpis{text-align:left}
  .fc-actions{width:100%}
  .fc-actions > button{flex:1}
}
`}</style>

      <div className="fc-head">
        <div className="fc-step" aria-label="Mês">
          <button aria-label="Mês anterior" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
            <ChevronLeft size={18} />
          </button>
          <span style={{ fontFamily: font.display, fontWeight: 700, fontSize: 18, minWidth: 150, textAlign: 'center', letterSpacing: '-0.02em' }}>
            {label}
          </span>
          <button aria-label="Próximo mês" disabled={!canNext} onClick={() => setMonth((m) => shiftMonth(m, 1))}>
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="fc-actions" style={{ display: 'flex', gap: 8 }}>
          <button style={{ ...btnLight, display: 'inline-flex', alignItems: 'center', gap: 8 }} onClick={() => setRelatorio(true)}>
            <FileDown size={16} aria-hidden="true" />
            Relatório
          </button>
          <button
            style={{ ...btnLight, display: 'inline-flex', alignItems: 'center', gap: 8 }}
            onClick={() => {
              setShowSetup(true)
              document.getElementById('fis-config')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          >
            <Settings2 size={16} aria-hidden="true" />
            Configuração
          </button>
        </div>
      </div>

      {emissionState && status !== 'INCOMPLETE' && <NfseMasterSwitch state={emissionState} onChanged={refetchEmission} />}

      <div className="fc-grid">
        <MonthHero
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
          month={month}
          thisMonth={THIS_MONTH}
          onPickMonth={setMonth}
        />
        <div className="fc-side">
          <AttentionCard month={month} refreshKey={refreshKey} onReemitted={bump} />
          <DasCard />
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <NotesList month={month} refreshKey={refreshKey} onChanged={bump} />
      </div>

      {summary && (
        <div style={{ background: '#fff', border: `1px solid ${fill.line}`, borderRadius: 20, padding: '4px 22px', marginBottom: 16 }}>
          <button className="fc-acc" aria-expanded={showYear} onClick={() => setShowYear((v) => !v)}>
            <span style={{ fontFamily: font.display, fontSize: 16, fontWeight: 700, color: ink.strong }}>Números de {year}</span>
            <span style={{ fontSize: 13, color: '#4b4b52' }}>{showYear ? 'Fechar' : 'Simples, serviços e faixa'}</span>
          </button>
          {showYear && (
            <div style={{ paddingBottom: 18 }}>
              <FiscalIdCard business={summary.business} profile={profile} />
              <FiscalCharts summary={summary} />
              <FiscalInsights summary={summary} />
            </div>
          )}
        </div>
      )}

      <div id="fis-config" style={{ background: '#fff', border: `1px solid ${fill.line}`, borderRadius: 20, padding: '4px 22px', scrollMarginTop: 120 }}>
        <button className="fc-acc" aria-expanded={showSetup} onClick={() => setShowSetup((v) => !v)}>
          <span style={{ fontFamily: font.display, fontSize: 16, fontWeight: 700, color: ink.strong }}>Configuração fiscal</span>
          <span style={{ fontSize: 13, color: '#4b4b52' }}>{STATUS_LABEL[status]}</span>
        </button>
        {showSetup && (
          <div style={{ paddingBottom: 20, borderTop: `1px solid ${fill.line}`, paddingTop: 18 }}>
            <FiscalSetup overview={overview} onChanged={onChanged} />
          </div>
        )}
      </div>

      {relatorio && <RelatorioModal onClose={() => setRelatorio(false)} />}
    </div>
  )
}
