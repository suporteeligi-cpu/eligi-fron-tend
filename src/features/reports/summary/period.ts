// src/features/reports/summary/period.ts
// @eligi:rptf-period - periodo e comparacao da tela de Relatorios (regras puras).
//
// Datas sao dias locais "YYYY-MM-DD". O back recebe from/to e decide o corte
// ("ate agora", "mesmo ponto"); aqui so monta o pedido e os textos.
import dayjs from 'dayjs'
import 'dayjs/locale/pt-br'

dayjs.locale('pt-br')

export type Gran = 'day' | 'week' | 'month' | 'year' | 'free'
export type CompareMode = 'previous' | 'lastYear' | 'years' | 'custom' | 'none'
export type Grain = 'auto' | 'day' | 'week' | 'month'

export interface PeriodState {
  gran: Gran
  from: string
  to: string
  compare: CompareMode
  /** quantos anos para tras em "varios anos" (1 a 4) */
  years: number
  cmpFrom: string
  cmpTo: string
  samePoint: boolean
  grain: Grain
}

const F = 'YYYY-MM-DD'

/** Hoje (local). Constante de modulo: o render nao le o relogio (pureza do React Compiler). */
export const TODAY = dayjs().format(F)

const d = (s: string) => dayjs(s) // 'YYYY-MM-DD' o dayjs le como dia local

function weekStart(s: string): dayjs.Dayjs {
  const x = d(s)
  return x.subtract((x.day() + 6) % 7, 'day') // segunda
}

export function presetRange(gran: Exclude<Gran, 'free'>, anchor: string): { from: string; to: string } {
  const x = d(anchor)
  switch (gran) {
    case 'day': return { from: anchor, to: anchor }
    case 'week': {
      const s = weekStart(anchor)
      return { from: s.format(F), to: s.add(6, 'day').format(F) }
    }
    case 'month': return { from: x.startOf('month').format(F), to: x.endOf('month').format(F) }
    case 'year': return { from: x.startOf('year').format(F), to: x.endOf('year').format(F) }
  }
}

export function initialPeriod(): PeriodState {
  return {
    gran: 'month',
    ...presetRange('month', TODAY),
    compare: 'previous',
    years: 2,
    cmpFrom: '',
    cmpTo: '',
    samePoint: true,
    grain: 'auto',
  }
}

export function daysOf(from: string, to: string): number {
  return d(to).diff(d(from), 'day') + 1
}

/** Anda um passo para tras (-1) ou para frente (+1). Null = nao pode (futuro). */
export function shiftPeriod(p: PeriodState, dir: -1 | 1): { from: string; to: string } | null {
  let from: string, to: string
  if (p.gran === 'free') {
    const n = daysOf(p.from, p.to)
    from = d(p.from).add(dir * n, 'day').format(F)
    to = d(p.to).add(dir * n, 'day').format(F)
  } else {
    const unit = p.gran === 'week' ? 'week' : p.gran
    const anchor = d(p.from).add(dir, unit).format(F)
    ;({ from, to } = presetRange(p.gran, anchor))
  }
  if (from > TODAY) return null
  return { from, to }
}

export function canGoNext(p: PeriodState): boolean {
  return shiftPeriod(p, 1) !== null
}

/** Agrupamentos aceitos pelo back para o tamanho do periodo. */
export function allowedGrains(from: string, to: string): Exclude<Grain, 'auto'>[] {
  const n = daysOf(from, to)
  const out: Exclude<Grain, 'auto'>[] = []
  if (n <= 92) out.push('day')
  if (n <= 400) out.push('week')
  out.push('month')
  return out
}

/** O periodo de comparacao personalizado nao pode encostar no atual. */
export function customOverlaps(p: PeriodState): boolean {
  if (!p.cmpFrom || !p.cmpTo) return false
  return !(p.cmpTo < p.from || p.cmpFrom > p.to)
}

export function toQuery(p: PeriodState): Record<string, string> {
  const q: Record<string, string> = { from: p.from, to: p.to, compare: p.compare }
  if (p.compare === 'years') q.years = String(p.years)
  if (p.compare === 'custom') { q.cmpFrom = p.cmpFrom; q.cmpTo = p.cmpTo }
  if (!p.samePoint) q.samePoint = '0'
  if (p.grain !== 'auto' && allowedGrains(p.from, p.to).includes(p.grain)) q.grain = p.grain
  return q
}

// ─── Textos ───────────────────────────────────────────────────────────────────

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function isWholeMonth(from: string, to: string): boolean {
  return d(from).date() === 1 && to === d(to).endOf('month').format(F)
}
function isWholeYear(from: string, to: string): boolean {
  return from.endsWith('-01-01') && to.endsWith('-12-31') && from.slice(0, 4) === to.slice(0, 4)
}

/** Nome curto de qualquer intervalo: "Dezembro 2026", "2025", "14–20 dez", "01/11/26 – 18/12/26". */
export function rangeTitle(from: string, to: string, short = false): string {
  if (isWholeYear(from, to)) return from.slice(0, 4)
  if (isWholeMonth(from, to) && from.slice(0, 7) === to.slice(0, 7)) {
    return short ? d(from).format('MMM YY').replace('.', '') : cap(d(from).format('MMMM YYYY'))
  }
  if (from === to) return short ? d(from).format('DD/MM/YY') : cap(d(from).format('ddd, DD MMM YYYY')).replace('.', '')
  const a = d(from), b = d(to)
  if (a.year() === b.year() && a.month() === b.month()) return `${a.format('DD')}–${b.format('DD MMM YYYY')}`.replace('.', '')
  return `${a.format('DD/MM/YY')} – ${b.format('DD/MM/YY')}`
}

/** "ate hoje", "ate dia 18", "ate 15h30" ou "" (intervalo inteiro). */
export function untilText(until: string | null, from: string, to: string): string {
  if (!until) return ''
  const u = dayjs(until)
  if (from !== to && u.format(F) === TODAY) return 'até hoje' // @eligi:rptf-ate-hoje
  if (from === to) return `até ${u.format('HH[h]mm')}`
  return `até dia ${u.format('DD')}${u.format('YYYY-MM') !== from.slice(0, 7) ? '/' + u.format('MM') : ''}`
}

export function compareText(p: PeriodState): string {
  switch (p.compare) {
    case 'none': return 'sem comparação'
    case 'lastYear': return 'vs mesmo período do ano passado'
    case 'years': {
      const y = Number(p.from.slice(0, 4))
      return 'vs ' + Array.from({ length: p.years }, (_, i) => String(y - i - 1)).join(', ')
    }
    case 'custom': return p.cmpFrom && p.cmpTo ? `vs ${rangeTitle(p.cmpFrom, p.cmpTo, true)}` : 'vs outro período'
    case 'previous':
      if (p.gran === 'month') return `vs ${d(p.from).subtract(1, 'month').format('MMMM')}`
      if (p.gran === 'year') return `vs ${Number(p.from.slice(0, 4)) - 1}`
      if (p.gran === 'week') return 'vs semana anterior'
      if (p.gran === 'day') return 'vs dia anterior'
      return 'vs período anterior'
  }
}

export const GRAN_LABEL: Record<Gran, string> = { day: 'Dia', week: 'Semana', month: 'Mês', year: 'Ano', free: 'Livre' }
export const GRAIN_LABEL: Record<Exclude<Grain, 'auto'>, string> = { day: 'Por dia', week: 'Por semana', month: 'Por mês' }

/** Atalhos do seletor. */
export function shortcut(id: 'today' | 'week' | 'month' | 'last30' | 'last12'): { gran: Gran; from: string; to: string } {
  switch (id) {
    case 'today': return { gran: 'day', ...presetRange('day', TODAY) }
    case 'week': return { gran: 'week', ...presetRange('week', TODAY) }
    case 'month': return { gran: 'month', ...presetRange('month', TODAY) }
    case 'last30': return { gran: 'free', from: d(TODAY).subtract(29, 'day').format(F), to: TODAY }
    case 'last12': return { gran: 'free', from: d(TODAY).subtract(11, 'month').startOf('month').format(F), to: TODAY }
  }
}

/** Ultimo grupo do grafico que ja aconteceu (o resto do periodo ainda nao existe). */
export function lastBucketIndex(from: string, until: string | null, grain: 'day' | 'week' | 'month'): number | null {
  if (!until) return null
  const u = dayjs(until).format(F)
  if (grain === 'day') return d(u).diff(d(from), 'day')
  if (grain === 'week') return Math.floor(weekStart(u).diff(weekStart(from), 'day') / 7)
  return d(u).startOf('month').diff(d(from).startOf('month'), 'month')
}
