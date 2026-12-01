// src/features/agenda/utils/holidays.ts
// @eligi:holidays - feriados e datas da agenda (dez/2026). Funcoes PURAS, sem rede.
//
// Feriado nacional: os 10 do calendario federal (Consciencia Negra desde a
// Lei 14.759/2023). Carnaval (seg e ter) e Corpus Christi sao PONTO FACULTATIVO,
// nao feriado. Estadual/municipal fica de fora: varia por cidade.
// Datas comemorativas: as que mexem com o movimento de salao e barbearia.

export type SpecialDayKind = 'HOLIDAY' | 'OPTIONAL' | 'COMMEMORATIVE'

export interface SpecialDay {
  date: string // "YYYY-MM-DD"
  kind: SpecialDayKind
  name: string
}

export const SPECIAL_DAY_KIND_LABEL: Record<SpecialDayKind, string> = {
  HOLIDAY:       'Feriado nacional',
  OPTIONAL:      'Ponto facultativo',
  COMMEMORATIVE: 'Data comemorativa',
}

const DAY_MS = 86_400_000

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function key(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`
}

function keyOf(t: number): string {
  return new Date(t).toISOString().slice(0, 10)
}

/** Domingo de Pascoa (Meeus/Jones/Butcher), meia-noite UTC. */
function easter(year: number): number {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return Date.UTC(year, month - 1, day)
}

/** n-esimo dia da semana (0=dom) do mes (1-12). */
function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7
}

const cache = new Map<number, Map<string, SpecialDay>>()

export function specialDaysOfYear(year: number): Map<string, SpecialDay> {
  const hit = cache.get(year)
  if (hit) return hit
  const out = new Map<string, SpecialDay>()
  const add = (date: string, kind: SpecialDayKind, name: string) => {
    // feriado vence ponto facultativo, que vence comemorativa, no mesmo dia
    const prev = out.get(date)
    const rank = { HOLIDAY: 3, OPTIONAL: 2, COMMEMORATIVE: 1 }
    if (!prev || rank[kind] > rank[prev.kind]) out.set(date, { date, kind, name })
  }
  const p = easter(year)

  add(key(year, 3, 8), 'COMMEMORATIVE', 'Dia da Mulher')
  add(key(year, 5, nthWeekday(year, 5, 0, 2)), 'COMMEMORATIVE', 'Dia das Mães')
  add(key(year, 6, 12), 'COMMEMORATIVE', 'Dia dos Namorados')
  add(key(year, 8, nthWeekday(year, 8, 0, 2)), 'COMMEMORATIVE', 'Dia dos Pais')
  add(key(year, 9, 15), 'COMMEMORATIVE', 'Dia do Cliente')
  add(key(year, 11, nthWeekday(year, 11, 4, 4) + 1), 'COMMEMORATIVE', 'Black Friday')
  add(key(year, 12, 24), 'COMMEMORATIVE', 'Véspera de Natal')
  add(key(year, 12, 31), 'COMMEMORATIVE', 'Réveillon')

  add(keyOf(p - 48 * DAY_MS), 'OPTIONAL', 'Carnaval')
  add(keyOf(p - 47 * DAY_MS), 'OPTIONAL', 'Carnaval')
  add(keyOf(p + 60 * DAY_MS), 'OPTIONAL', 'Corpus Christi')

  add(key(year, 1, 1), 'HOLIDAY', 'Confraternização Universal')
  add(keyOf(p - 2 * DAY_MS), 'HOLIDAY', 'Sexta-feira Santa')
  add(key(year, 4, 21), 'HOLIDAY', 'Tiradentes')
  add(key(year, 5, 1), 'HOLIDAY', 'Dia do Trabalho')
  add(key(year, 9, 7), 'HOLIDAY', 'Independência do Brasil')
  add(key(year, 10, 12), 'HOLIDAY', 'Nossa Senhora Aparecida')
  add(key(year, 11, 2), 'HOLIDAY', 'Finados')
  add(key(year, 11, 15), 'HOLIDAY', 'Proclamação da República')
  if (year >= 2024) add(key(year, 11, 20), 'HOLIDAY', 'Consciência Negra')
  add(key(year, 12, 25), 'HOLIDAY', 'Natal')

  cache.set(year, out)
  return out
}

/** Dia especial do dia civil "YYYY-MM-DD", ou null. */
export function getSpecialDay(dayKey: string): SpecialDay | null {
  const year = Number(dayKey.slice(0, 4))
  if (!Number.isInteger(year)) return null
  return specialDaysOfYear(year).get(dayKey) ?? null
}

/** Marca do calendario da Agenda (CalendarPicker.dayMark). */
export function agendaDayMark(dayKey: string): { tone: 'info' | 'warning'; label: string } | null {
  const s = getSpecialDay(dayKey)
  if (!s) return null
  return {
    tone: s.kind === 'COMMEMORATIVE' ? 'warning' : 'info',
    label: `${s.name} · ${SPECIAL_DAY_KIND_LABEL[s.kind].toLowerCase()}`,
  }
}
