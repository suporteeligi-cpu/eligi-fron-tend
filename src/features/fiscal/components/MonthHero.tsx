'use client'
// @eligi:fis-month-hero — o mês em destaque (direção B): total emitido, notas,
// ISS e ticket, e as 12 barras do ano. Tocar numa barra troca o mês da tela.

import type { FiscalSummary } from '../types'
import { MONTHS, brl, fill, font, kicker, splitBRL } from '../ui'

interface Props {
  summary: FiscalSummary | null
  loading: boolean
  error: string | null
  month: string
  thisMonth: string
  onPickMonth: (month: string) => void
}

const MONTH_NAMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export default function MonthHero({ summary, loading, error, month, thisMonth, onPickMonth }: Props) {
  const year = Number(month.slice(0, 4))
  const m = Number(month.slice(5, 7))
  const isCurrent = month === thisMonth
  const point = summary?.monthly.find((p) => p.month === m)
  const total = point?.total ?? 0
  const count = point?.count ?? 0
  const iss = isCurrent && summary ? summary.current.issEstimado : (total * (summary?.business.aliquotaIss ?? 0)) / 100
  const ticket = count > 0 ? total / count : 0
  const delta = isCurrent ? summary?.current.deltaPct ?? null : null
  const max = Math.max(1, ...(summary?.monthly.map((p) => p.total) ?? [1]))
  const { int, cents } = splitBRL(total)

  return (
    <section
      aria-label={`Notas de ${MONTH_NAMES[m - 1]} de ${year}`}
      style={{ background: '#fff', border: `1px solid ${fill.line}`, borderRadius: 20, padding: '22px 24px', minWidth: 0 }}
    >
      <div className="fh-top">
        <div style={{ minWidth: 0 }}>
          <div style={kicker}>
            Emitido em {MONTH_NAMES[m - 1]}
            {isCurrent ? ' · até agora' : ''}
          </div>
          {loading ? (
            <div style={{ height: 56, width: 220, borderRadius: 12, background: '#f3f3f6', marginTop: 8 }} />
          ) : error ? (
            <div style={{ fontSize: 14, color: '#4b4b52', marginTop: 10 }}>Não foi possível carregar o resumo do ano.</div>
          ) : (
            <>
              <div
                className="fh-big"
                style={{ fontFamily: font.display, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.05, marginTop: 6, fontVariantNumeric: 'tabular-nums', color: '#111114' }}
              >
                R$ {int}
                <span style={{ fontSize: '0.5em', color: '#6b6b73' }}>{cents}</span>
              </div>
              <div style={{ fontSize: 13.5, color: '#4b4b52', marginTop: 4 }}>
                {count} {count === 1 ? 'nota válida' : 'notas válidas'}
                {delta !== null && (
                  <>
                    {' · '}
                    <span style={{ color: delta >= 0 ? '#0f6e56' : '#b45309', fontWeight: 600 }}>
                      {delta >= 0 ? '↑' : '↓'} {Math.abs(Math.round(delta))}%
                    </span>{' '}
                    {isCurrent ? 'vs mês anterior até hoje' : 'vs mês anterior'}
                  </>
                )}
              </div>
            </>
          )}
        </div>
        {!loading && !error && (
          <div className="fh-kpis">
            <div>
              <div style={{ ...kicker, fontSize: 10.5 }}>ISS estimado</div>
              <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 20, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{brl(iss)}</div>
            </div>
            <div>
              <div style={{ ...kicker, fontSize: 10.5 }}>Ticket médio</div>
              <div style={{ fontFamily: font.display, fontWeight: 700, fontSize: 20, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{brl(ticket)}</div>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 96, marginTop: 18 }}>
        {MONTHS.map((label, i) => {
          const key = `${year}-${String(i + 1).padStart(2, '0')}`
          const v = summary?.monthly.find((p) => p.month === i + 1)?.total ?? 0
          const future = key > thisMonth
          const on = key === month
          return (
            <button
              key={label}
              type="button"
              disabled={future}
              onClick={() => onPickMonth(key)}
              aria-label={`${MONTH_NAMES[i]}: ${brl(v)}`}
              aria-pressed={on}
              style={{
                height: '100%',
                border: 'none',
                padding: 0,
                background: 'transparent',
                display: 'flex',
                alignItems: 'flex-end',
                cursor: future ? 'default' : 'pointer',
                minHeight: 44,
              }}
            >
              <span
                style={{
                  width: '100%',
                  height: `${Math.max(6, (v / max) * 100)}%`,
                  borderRadius: 6,
                  background: on ? '#111114' : future ? '#f3f3f6' : '#e4e4e9',
                  transition: 'height .3s ease',
                }}
              />
            </button>
          )
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 6, marginTop: 6 }}>
        {MONTHS.map((label, i) => (
          <span
            key={label}
            style={{
              fontFamily: font.mono,
              fontSize: 10.5,
              textAlign: 'center',
              color: i + 1 === m ? '#111114' : '#6b6b73',
              fontWeight: i + 1 === m ? 600 : 400,
              textTransform: 'uppercase',
            }}
          >
            {label}
          </span>
        ))}
      </div>
    </section>
  )
}
