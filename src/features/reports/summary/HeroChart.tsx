// src/features/reports/summary/HeroChart.tsx
// @eligi:rptf-hero-chart - grafico do "Quanto entrou?": receita ACUMULADA so ate agora,
// periodo atual (linha cheia com area) x a primeira comparacao (tracejada) nos mesmos grupos.
// Mostrar o mes inteiro deixava a linha espremida no comeco (dia 4 de 31) e o valor por dia
// sobe e desce demais para um grafico pequeno, sem eixo.
'use client'

import { Area, ComposedChart, Line, ResponsiveContainer, YAxis } from 'recharts'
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

export default function HeroChart({ labels, current, compare, cutAt, currentName, compareName }: Props) {
  const last = Math.min(cutAt ?? labels.length - 1, labels.length - 1)
  if (last < 1) return null
  const cur = cumulative(current, last)
  const cmp = compare ? cumulative(compare, last) : null
  const rows = cur.map((v, i) => ({ c: v, p: cmp ? cmp[i] : null }))

  return (
    <span className="rq-hc">
      <span className="rq-hc-legend">
        <span><i className="solid" />{currentName}</span>
        {cmp && compareName && <span><i className="dash" />{compareName}</span>}
      </span>
      <span className="rq-hc-plot">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 6, bottom: 2, left: 6 }}>
            <defs>
              <linearGradient id="rqHeroFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={RQ.INK} stopOpacity={0.12} />
                <stop offset="100%" stopColor={RQ.INK} stopOpacity={0} />
              </linearGradient>
            </defs>
            <YAxis hide domain={[0, 'dataMax']} />
            {cmp && (
              <Line type="monotone" dataKey="p" stroke={RQ.CMP} strokeWidth={1.5} strokeDasharray="4 4"
                dot={false} isAnimationActive={false} />
            )}
            <Area type="monotone" dataKey="c" stroke={RQ.INK} strokeWidth={2.2} fill="url(#rqHeroFill)"
              dot={false} activeDot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </span>
      <span className="rq-hc-axis">
        <span>{labels[0]}</span>
        <span>{cutAt != null && cutAt < labels.length - 1 ? 'agora' : labels[last]}</span>
      </span>
    </span>
  )
}
