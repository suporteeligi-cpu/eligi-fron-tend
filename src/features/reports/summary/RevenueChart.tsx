// src/features/reports/summary/RevenueChart.tsx
// @eligi:rptf-chart - receita por grupo: periodo atual (linha cheia) x comparacoes (tracejadas).
'use client'

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { RQ } from './rqStyles'
import { brl0 } from './questions'

interface Props {
  labels: string[]
  current: number[]
  compare: number[][]
  names: string[]
  compact?: boolean
  /** depois deste grupo o periodo ainda nao aconteceu: a linha para */
  cutAt?: number | null
  /** a comparacao para no mesmo ponto */
  cutCompare?: boolean
}

const CMP_COLORS = [RQ.CMP, RQ.CMP2, '#b8b8c0', '#dcdce2']

export default function RevenueChart({ labels, current, compare, names, compact, cutAt = null, cutCompare = false }: Props) {
  const rows = labels.map((label, i) => {
    const after = cutAt != null && i > cutAt
    const r: Record<string, string | number | null> = { label, c0: after ? null : (current[i] ?? null) }
    compare.forEach((s, k) => { r[`p${k}`] = after && cutCompare ? null : (s[i] ?? null) })
    return r
  })
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 6, right: 8, bottom: 0, left: compact ? 0 : 4 }}>
        {!compact && <CartesianGrid stroke="rgba(17,17,20,.06)" vertical={false} />}
        <XAxis dataKey="label" hide={compact} tick={{ fontSize: 11, fill: RQ.FAINT }} tickLine={false} axisLine={false} minTickGap={18} />
        <YAxis hide={compact} width={56} tick={{ fontSize: 11, fill: RQ.FAINT }} tickLine={false} axisLine={false}
          tickFormatter={(v) => (Number(v) >= 1000 ? `${String(Math.round(Number(v) / 100) / 10).replace('.', ',')}k` : String(v))} />
        <Tooltip
          cursor={{ stroke: 'rgba(17,17,20,.15)' }}
          contentStyle={{ borderRadius: 12, border: '.5px solid rgba(17,17,20,.12)', fontSize: 12 }}
          formatter={(value, name) => [brl0(Number(value ?? 0)), String(name)]}
        />
        {compare.map((_, k) => (
          <Line key={k} type="monotone" dataKey={`p${k}`} name={names[k + 1] ?? `Comparação ${k + 1}`}
            stroke={CMP_COLORS[k] ?? RQ.CMP2} strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
        ))}
        {/* @eligi:rptf-verde - periodo atual em verde, mais grosso que as comparacoes */}
        <Line type="monotone" dataKey="c0" name={names[0] ?? 'Atual'} stroke={RQ.GREEN} strokeWidth={2.6} dot={false}
          activeDot={{ r: 4, fill: RQ.GREEN, stroke: '#fff', strokeWidth: 1.5 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export { CMP_COLORS }
