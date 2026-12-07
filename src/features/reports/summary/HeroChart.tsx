// src/features/reports/summary/HeroChart.tsx
// @eligi:rptf-hero-chart - grafico do "Quanto entrou?": receita ACUMULADA so ate agora,
// periodo atual (linha verde com area) x a primeira comparacao (tracejada cinza) nos mesmos grupos.
// Mostrar o mes inteiro deixava a linha espremida no comeco (dia 4 de 31) e o valor por dia
// sobe e desce demais para um grafico pequeno, sem eixo.
// @eligi:rptf-verde - verde so na linha do periodo atual, com ponto no "hoje"; grade leve para dar escala.
'use client'

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, YAxis } from 'recharts'
import { RQ } from './rqStyles'

interface Props {
  labels: string[]
  current: number[]
  compare: number[] | null
  /** ultimo grupo que ja aconteceu; null = periodo inteiro */
  cutAt: number | null
  currentName: string
  compareName: string | null
}

function cumulative(values: number[], upTo: number): number[] {
  const out: number[] = []
  let acc = 0
  for (let i = 0; i <= upTo; i++) {
    acc += values[i] ?? 0
    out.push(Math.round(acc * 100) / 100)
  }
  return out
}

interface DotProps { cx?: number; cy?: number; index?: number }

export default function HeroChart({ labels, current, compare, cutAt, currentName, compareName }: Props) {
  const last = Math.min(cutAt ?? labels.length - 1, labels.length - 1)
  if (last < 1) return null
  const cur = cumulative(current, last)
  const cmp = compare ? cumulative(compare, last) : null
  const rows = cur.map((v, i) => ({ c: v, p: cmp ? cmp[i] : null }))
  const ongoing = cutAt != null && cutAt < labels.length - 1

  // ponto so no ultimo valor (o "hoje")
  const endDot = (props: DotProps) => {
    const { cx, cy, index } = props
    if (index !== rows.length - 1 || cx == null || cy == null) return <g key={`d${index}`} />
    return (
      <g key="end">
        <circle cx={cx} cy={cy} r={7} fill={RQ.GREEN} opacity={0.18} />
        <circle cx={cx} cy={cy} r={3.8} fill={RQ.GREEN} stroke="#fff" strokeWidth={1.5} />
      </g>
    )
  }

  return (
    <span className="rq-hc">
      <span className="rq-hc-legend">
        <span className="cur"><i />{currentName}{ongoing ? ' (até hoje)' : ''}</span>
        {cmp && compareName && <span><i className="dash" />{compareName}</span>}
      </span>
      <span className="rq-hc-plot">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 10, right: 10, bottom: 2, left: 6 }}>
            <defs>
              <linearGradient id="rqHeroFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={RQ.GREEN} stopOpacity={0.22} />
                <stop offset="100%" stopColor={RQ.GREEN} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(17,17,20,.06)" vertical={false} />
            <YAxis hide domain={[0, 'dataMax']} />
            {cmp && (
              <Line type="monotone" dataKey="p" stroke={RQ.CMP} strokeWidth={1.6} strokeDasharray="5 4"
                dot={false} isAnimationActive={false} />
            )}
            <Area type="monotone" dataKey="c" stroke={RQ.GREEN} strokeWidth={2.6} fill="url(#rqHeroFill)"
              dot={endDot} activeDot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </span>
      <span className="rq-hc-axis">
        <span>{labels[0]}</span>
        {ongoing ? <b>hoje</b> : <span>{labels[last]}</span>}
      </span>
    </span>
  )
}
