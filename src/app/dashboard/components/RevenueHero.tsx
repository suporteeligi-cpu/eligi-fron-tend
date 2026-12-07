'use client'
// src/app/dashboard/components/RevenueHero.tsx
// @eligi:vg-a-hero - "Quanto entrou" da Visao geral, direcao A (dez/2026).
// Substitui o RevenueSparkline. Mesma leitura do destaque dos Relatorios:
// numero grande, comparacao no MESMO PONTO do periodo anterior (o back corta
// a comparacao no mesmo instante, @eligi:dash-mesmo-ponto) e grafico
// ACUMULADO em verde com o periodo anterior tracejado.
// A linha atual para no "agora": `nowHour` vem da pagina (lido uma vez na
// montagem), nunca de Date.now() no render.

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'

import type { DashboardKPIs, DashboardPeriod, RevenueChartPoint } from '@/features/dashboard/types'
import { fmtBRL, fmtGrowth } from '@/features/dashboard/utils/format'
import { VG } from '../vgStyles'

const CHART_H = 168

const TITLE: Record<DashboardPeriod, string> = {
  today: 'Quanto entrou hoje',
  '7d':  'Quanto entrou em 7 dias',
  '30d': 'Quanto entrou em 30 dias',
}
const CUR_NAME: Record<DashboardPeriod, string> = { today: 'hoje', '7d': 'estes 7 dias', '30d': 'estes 30 dias' }
const PREV_NAME: Record<DashboardPeriod, string> = { today: 'ontem', '7d': 'os 7 dias antes', '30d': 'os 30 dias antes' }

/** "R$ 1.284,50" -> ["R$ 1.284", ",50"] para os centavos menores. */
function splitMoney(v: number): [string, string] {
  const s = fmtBRL(v)
  const i = s.lastIndexOf(',')
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i)]
}

interface Row { label: string; atual: number | null; antes: number | null }

/** Acumula as duas series; a atual para no ultimo grupo ja vivido. */
export function buildCumulative(points: RevenueChartPoint[], period: DashboardPeriod, nowHour: number): Row[] {
  let a = 0
  let b = 0
  const hasPrev = points.some(p => typeof p.prev === 'number')
  return points.map(p => {
    a += p.value
    b += p.prev ?? 0
    const hour = parseInt(p.label, 10)
    const future = period === 'today' && Number.isFinite(hour) && hour > nowHour
    return {
      label: p.label,
      atual: future ? null : Math.round(a * 100) / 100,
      antes: hasPrev ? Math.round(b * 100) / 100 : null,
    }
  })
}

function hasClubTicket(k: DashboardKPIs): boolean {
  return (k.revenueClub ?? 0) > 0
    || (k.ticketWalkIn != null && Math.abs(k.ticketWalkIn - k.ticketAverage) >= 0.5)
}

interface Props {
  kpis:    DashboardKPIs
  data:    RevenueChartPoint[]
  period:  DashboardPeriod
  nowHour: number
}

export default function RevenueHero({ kpis, data, period, nowHour }: Props) {
  const [whole, cents] = splitMoney(kpis.revenue)
  const g = fmtGrowth(kpis.revenueGrowth)
  const rows = buildCumulative(data, period, nowHour)
  const empty = rows.every(r => !r.atual && !r.antes)
  const hasPrev = rows.some(r => r.antes != null)
  const dense = rows.length > 10

  // Sem base (periodo anterior zerado): nao inventa percentual.
  const pill =
    kpis.revenueGrowth == null
      ? (kpis.revenue > 0 ? { text: `${PREV_NAME[period]} sem venda`, tone: 'neutral' as const } : null)
      : kpis.revenueGrowth === 0 && kpis.revenue === 0
        ? null
        : {
            text: `${g.positive === true ? '↑' : g.positive === false ? '↓' : '='} ${Math.abs(Math.round(kpis.revenueGrowth))}% vs ${PREV_NAME[period]}${period === 'today' ? ' até esta hora' : ''}`,
            tone: g.positive === true ? 'ok' as const : g.positive === false ? 'bad' as const : 'neutral' as const,
          }
  const pillStyle =
    pill?.tone === 'ok'  ? { background: VG.GREEN_BG, color: VG.GREEN_INK } :
    pill?.tone === 'bad' ? { background: VG.BAD_BG, color: VG.BAD } :
                           { background: VG.TRACK, color: VG.MUTED }

  const lastIdx = rows.reduce((acc, r, i) => (r.atual != null ? i : acc), -1)

  return (
    <section className="vg-card" style={{ padding: '22px 22px 16px' }} aria-labelledby="vg-hero-t">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div className="vg-eye" id="vg-hero-t">{TITLE[period]}</div>
          <div className="vg-num" style={{ fontSize: 'clamp(38px, 9vw, 50px)', fontWeight: 600, lineHeight: 1.05, marginTop: 6 }}>
            {whole}<span className="vg-cents">{cents}</span>
          </div>
          {pill && (
            <span className="vg-pill" style={{ ...pillStyle, marginTop: 8 }}>{pill.text}</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
          <div>
            <div className="vg-eye">{hasClubTicket(kpis) ? 'Por atendimento' : 'Ticket médio'}</div>
            <div className="vg-num" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{fmtBRL(kpis.ticketAverage)}</div>
            {hasClubTicket(kpis) && (
              <small style={{ fontSize: 12, color: VG.FAINT }}>avulso {fmtBRL(kpis.ticketWalkIn ?? 0)}</small>
            )}
          </div>
          {(kpis.revenueClub ?? 0) > 0 && (
            <div>
              <div className="vg-eye">Do clube</div>
              <div className="vg-num" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{fmtBRL(kpis.revenueClub ?? 0)}</div>
            </div>
          )}
        </div>
      </div>

      <div
        style={{ width: '100%', height: CHART_H, marginTop: 14 }}
        role="img"
        aria-label={empty
          ? 'Ainda não entrou dinheiro neste período'
          : `Receita acumulada: ${fmtBRL(kpis.revenue)} até agora${hasPrev ? `, comparada com ${PREV_NAME[period]}` : ''}`}
      >
        {empty ? (
          <div style={{ height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', color: VG.FAINT, fontSize: 14, padding: '0 16px' }}>
            Ainda não entrou dinheiro {period === 'today' ? 'hoje' : 'neste período'}. As vendas do caixa aparecem aqui na hora.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 12 }}>
              <defs>
                <linearGradient id="vgHeroFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={VG.GREEN} stopOpacity={0.24} />
                  <stop offset="100%" stopColor={VG.GREEN} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#eeeef1" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: VG.FAINT }}
                axisLine={false}
                tickLine={false}
                interval={dense ? 'preserveStartEnd' : 0}
                minTickGap={dense ? 24 : 6}
              />
              <YAxis hide domain={[0, 'auto']} />
              <Tooltip
                cursor={{ stroke: 'rgba(17,17,20,.15)', strokeWidth: 1 }}
                contentStyle={{ borderRadius: 12, border: `.5px solid ${VG.LINE}`, boxShadow: '0 6px 20px rgba(0,0,0,.1)', fontSize: 12, padding: '6px 10px' }}
                labelStyle={{ color: VG.FAINT, fontSize: 11, marginBottom: 2 }}
                formatter={(value: unknown, name: unknown): [string, string] => {
                  const n = typeof value === 'number' ? value : Number(value)
                  return [fmtBRL(Number.isFinite(n) ? n : 0), name === 'antes' ? PREV_NAME[period] : CUR_NAME[period]]
                }}
              />
              {hasPrev && (
                <Line type="monotone" dataKey="antes" stroke={VG.CMP} strokeWidth={2} strokeDasharray="5 5" dot={false} activeDot={false} isAnimationActive={false} />
              )}
              <Area
                type="monotone"
                dataKey="atual"
                stroke={VG.GREEN}
                strokeWidth={2.6}
                fill="url(#vgHeroFill)"
                connectNulls={false}
                dot={(p: { index?: number; cx?: number; cy?: number }) =>
                  p.index === lastIdx && p.cx != null && p.cy != null
                    ? <circle key="vg-end" cx={p.cx} cy={p.cy} r={5} fill={VG.GREEN} stroke="#fff" strokeWidth={2} />
                    : <g key={`vg-d${p.index}`} />}
                activeDot={{ r: 5, fill: VG.GREEN, stroke: '#fff', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginTop: 6, fontSize: 13, color: VG.MUTED }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden style={{ width: 14, height: 3, borderRadius: 2, background: VG.GREEN }} />{CUR_NAME[period]}{period === 'today' ? ' até agora' : ''}
        </span>
        {hasPrev && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span aria-hidden style={{ width: 14, borderTop: `2px dashed ${VG.CMP}` }} />{PREV_NAME[period]}
          </span>
        )}
        <Link href="/dashboard/relatorios" className="vg-link" style={{ marginLeft: 'auto', textDecoration: 'none' }}>
          Ver relatório <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
    </section>
  )
}
