// src/features/reports/summary/QuestionWindow.tsx
// @eligi:rptf-qwindow - janela de uma pergunta: Resumo · Evolucao · Comparar · Detalhe.
// O Detalhe termina no relatorio completo do mes (paineis antigos), para nada se perder.
'use client'

import { useState } from 'react'
import RqWindow, { type WinTab } from './RqWindow'
import RevenueChart, { CMP_COLORS } from './RevenueChart'
import { RQ } from './rqStyles'
import { GRAIN_LABEL, allowedGrains, lastBucketIndex, rangeTitle, type Grain } from './period'
import type { Question, QuestionId } from './questions'
import type { SummaryData } from './types'
import PainelFull from './PainelFull'

interface Props {
  q: Question
  data: SummaryData
  title: string
  onGrain: (g: Grain) => void
  onClose: () => void
}

type TabId = 'resumo' | 'evolucao' | 'comparar' | 'detalhe'

export default function QuestionWindow({ q, data, title, onGrain, onClose }: Props) {
  const tabs: WinTab[] = [{ id: 'resumo', label: 'Resumo' }]
  if (q.id === 'entrou') tabs.push({ id: 'evolucao', label: 'Evolução' })
  if (q.cmp.length > 0 && data.comparisons.length > 0) tabs.push({ id: 'comparar', label: 'Comparar' })
  tabs.push({ id: 'detalhe', label: 'Detalhe' })
  const [tab, setTab] = useState<TabId>('resumo')

  const names = [rangeTitle(data.period.from, data.period.to, true), ...data.comparisons.map((c) => rangeTitle(c.from, c.to, true))]
  const month = data.period.to.slice(0, 7)

  return (
    <RqWindow title={q.q} subtitle={title} tabs={tabs} tab={tab} onTab={(id) => setTab(id as TabId)} onClose={onClose}>
      {tab === 'resumo' && (
        <>
          <div className="rqw-big rq-num">{q.big}{q.cents && <span className="rq-cents">{q.cents}</span>}</div>
          {q.delta && (
            <div style={{ marginTop: 8 }}>
              <span className={`rq-delta ${q.delta.tone}`}>{q.delta.text}</span>
              <span style={{ fontSize: 12, color: RQ.FAINT }}> × {names[1]}</span>
            </div>
          )}
          <p className="rqw-say">{q.say}</p>
          {q.rows.length > 0 && <Rows rows={q.rows.slice(0, 6)} />}
          {q.rows.length > 6 && (
            <button type="button" className="rq-btn2" style={{ marginTop: 10, width: '100%' }} onClick={() => setTab('detalhe')}>
              Ver todos ({q.rows.length})
            </button>
          )}
        </>
      )}

      {tab === 'evolucao' && (
        <>
          <div className="rqw-chips" role="group" aria-label="Agrupar">
            {allowedGrains(data.period.from, data.period.to).map((g) => (
              <button key={g} type="button" className="rqw-chip" aria-pressed={data.grain === g} onClick={() => onGrain(g)}>
                {GRAIN_LABEL[g]}
              </button>
            ))}
          </div>
          <div className="rqw-chart">
            <RevenueChart labels={data.entrou.serie.labels} current={data.entrou.serie.current} compare={data.entrou.serie.compare} names={names}
              cutAt={lastBucketIndex(data.period.from, data.period.until, data.grain)} cutCompare={data.samePoint} />
          </div>
          <div className="rqw-legend">
            <span><i />{names[0]}</span>
            {data.comparisons.map((_, k) => (
              <span key={k}><i style={{ borderTopStyle: 'dashed', borderTopColor: CMP_COLORS[k] }} />{names[k + 1]}</span>
            ))}
          </div>
          <p className="rq-note">Receita confirmada em cada {data.grain === 'day' ? 'dia' : data.grain === 'week' ? 'semana' : 'mês'}, já sem as notas de crédito.{data.period.until ? ' A comparação para no mesmo ponto do período atual.' : ''}</p>
        </>
      )}

      {tab === 'comparar' && (
        <>
          <div className="rqw-scroll">
            <table className="rqw-tbl">
              <thead>
                <tr><th>&nbsp;</th>{names.map((n, i) => <th key={i}>{n}</th>)}</tr>
              </thead>
              <tbody>
                {q.cmp.map((r) => (
                  <tr key={r.label}>
                    <td title={r.label}>{r.label}</td>
                    {r.values.map((v, i) => (
                      <td key={i} style={i === 0 ? { fontWeight: 600 } : undefined}>
                        {v}
                        {i > 0 && r.delta[i - 1] && (
                          <div className={`rq-delta ${r.delta[i - 1]!.tone}`} style={{ display: 'block', fontSize: 11, marginTop: 2 }}>
                            {r.delta[i - 1]!.text}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="rq-note">A seta mostra quanto o período atual ficou acima ou abaixo de cada coluna. Verde é bom, vermelho pede atenção. Sem seta: não havia base para comparar.</p>
        </>
      )}

      {tab === 'detalhe' && (
        <>
          {q.rows.length > 0 ? <Rows rows={q.rows} /> : <div className="rq-state"><p>Nada para mostrar neste período.</p></div>}
          <div className="rqw-full">
            <div className="rqw-sec">Relatório completo de {rangeTitle(`${month}-01`, endOfMonth(month))}</div>
            <PainelFull id={q.id as QuestionId} month={month} />
          </div>
        </>
      )}
    </RqWindow>
  )
}

function Rows({ rows }: { rows: Question['rows'] }) {
  return (
    <div className="rqw-rows">
      {rows.map((r, i) => (
        <div key={i} className="rqw-row">
          <span className="l" title={r.label}>{r.label}</span>
          <span className="v rq-num">{r.value}</span>
          {r.note && <span className="n">{r.note}</span>}
        </div>
      ))}
    </div>
  )
}

function endOfMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${ym}-${String(last).padStart(2, '0')}`
}
