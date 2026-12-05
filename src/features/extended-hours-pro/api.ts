// src/features/extended-hours-pro/api.ts
// @eligi:pxh-fe-api — Modo Dezembro por profissional: contrato com
// GET/PUT /extended-hours-pro/team(/:id) e /extended-hours-pro/me.
// O "hoje" vem do back (dto.today): Date.now() no render quebra a pureza do
// React Compiler e erra o fuso do estabelecimento.
import api from '@/shared/lib/apiClient'

export type PxhConfig = {
  active: boolean
  dates: string[]
  floorTime: string | null
  ceilTime: string | null
  noticeMinutes: number
  activatedAt: string | null
  updatedAt: string
}

export type PxhHour = { weekday: number; startTime: string; endTime: string }

export type PxhProfessional = {
  id: string
  name: string
  avatarUrl: string | null
  availableOnline: boolean
  hours: PxhHour[]
  config: PxhConfig | null
}

export type PxhLimits = { floorMin: string; ceilMax: string; noticeOptions: number[]; noticeDefault: number }

export type PxhTeamDto = {
  today: string
  year: number
  limits: PxhLimits
  lastSelfChange: { professionalId: string; at: string } | null
  professionals: PxhProfessional[]
}

export type PxhMeDto = Omit<PxhTeamDto, 'professionals' | 'lastSelfChange'> & { professional: PxhProfessional }

export type PxhInput = { dates: string[]; floorTime: string | null; ceilTime: string | null; noticeMinutes: number }

function unwrap<T>(r: { data?: { data?: T } | T }): T {
  const d = r.data as { data?: T } | undefined
  return (d && typeof d === 'object' && 'data' in d ? d.data : r.data) as T
}

export function fetchTeam(): Promise<PxhTeamDto> {
  return api.get('/extended-hours-pro/team').then((r) => unwrap<PxhTeamDto>(r))
}

export function saveTeamMember(professionalId: string, body: PxhInput & { active: boolean }): Promise<PxhTeamDto> {
  return api.put(`/extended-hours-pro/team/${encodeURIComponent(professionalId)}`, body).then((r) => unwrap<PxhTeamDto>(r))
}

export function fetchMe(): Promise<PxhMeDto> {
  return api.get('/extended-hours-pro/me').then((r) => unwrap<PxhMeDto>(r))
}

export function saveMe(body: PxhInput): Promise<PxhMeDto> {
  return api.put('/extended-hours-pro/me', body).then((r) => unwrap<PxhMeDto>(r))
}

/** Mensagem do back (422 com o motivo, 429 do limite) ou texto padrao. */
export function errorText(e: unknown): string {
  const status = errorStatus(e)
  if (status === 429) return 'Muitas mudanças seguidas. Espere alguns minutos e tente de novo.'
  if (status === 403) return 'Só o dono ou o gerente mudam o Modo Dezembro da equipe.'
  const data = (e as { response?: { data?: { message?: string; error?: string } } })?.response?.data
  if (status && status >= 500) return 'Não salvou. Tente de novo.'
  return data?.message || data?.error || 'Não salvou. Confira a conexão e tente de novo.'
}

export function errorStatus(e: unknown): number | null {
  const s = (e as { response?: { status?: number } })?.response?.status
  return typeof s === 'number' ? s : null
}

export function errorCode(e: unknown): string | null {
  const c = (e as { response?: { data?: { code?: string } } })?.response?.data?.code
  return typeof c === 'string' ? c : null
}

// ─── datas e horas (puras) ────────────────────────────────────────────────

const toUtc = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return Date.UTC(y, m - 1, day)
}

/** 0 = domingo, igual ao weekday do back. */
export function weekdayOf(d: string): number {
  return new Date(toUtc(d)).getUTCDay()
}

export function hhmmToMin(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export function minToHhmm(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Janela normal de um dia da semana (primeiro inicio, ultimo fim) ou null = folga. */
export function dayWindow(hours: PxhHour[], weekday: number): { start: string; end: string } | null {
  const h = hours.filter((x) => x.weekday === weekday)
  if (h.length === 0) return null
  const start = h.reduce((a, x) => (x.startTime < a ? x.startTime : a), h[0].startTime)
  const end = h.reduce((a, x) => (x.endTime > a ? x.endTime : a), h[0].endTime)
  return { start, end }
}

/** Dia de referencia para resumir: o primeiro dia escolhido; senao o mais longo da semana. */
export function referenceWindow(p: PxhProfessional, dates: string[]): { start: string; end: string } | null {
  for (const d of dates) {
    const w = dayWindow(p.hours, weekdayOf(d))
    if (w) return w
  }
  let best: { start: string; end: string } | null = null
  for (let wd = 0; wd < 7; wd++) {
    const w = dayWindow(p.hours, wd)
    if (w && (!best || hhmmToMin(w.end) - hhmmToMin(w.start) > hhmmToMin(best.end) - hhmmToMin(best.start))) best = w
  }
  return best
}

/** Dias de dezembro do ano, em semanas (segunda primeiro). null = casa vazia. */
export function decemberWeeks(year: number): (string | null)[][] {
  const first = `${year}-12-01`
  const lead = (weekdayOf(first) + 6) % 7
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= 31; d++) cells.push(`${year}-12-${String(d).padStart(2, '0')}`)
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** "2026-12-15" -> "Ter 15" */
export function dayLabel(d: string): string {
  return `${WD[weekdayOf(d)]} ${Number(d.slice(8, 10))}`
}

/** Dias em faixas: ["15","16","17","22"] -> "15 a 17 e 22 dez" */
export function datesSummary(dates: string[]): string {
  const ds = [...dates].sort().map((d) => Number(d.slice(8, 10)))
  if (ds.length === 0) return 'nenhum dia'
  const runs: [number, number][] = []
  let a = ds[0]
  let b = ds[0]
  for (let i = 1; i <= ds.length; i++) {
    if (i < ds.length && ds[i] === b + 1) { b = ds[i]; continue }
    runs.push([a, b])
    if (i < ds.length) { a = ds[i]; b = ds[i] }
  }
  const sep = runs.length > 1 ? ', ' : ' e '
  const parts = runs.map(([x, y]) => (x === y ? `${x}` : y === x + 1 ? `${x}${sep}${y}` : `${x} a ${y}`))
  const head = parts.slice(0, -1).join(', ')
  return `${head ? `${head} e ` : ''}${parts[parts.length - 1]} dez`
}

export function noticeLabel(min: number): string {
  if (min % 1440 === 0) return min === 1440 ? '1 dia' : `${min / 1440} dias`
  if (min % 60 === 0) return min === 60 ? '1 h' : `${min / 60} h`
  return `${min} min`
}

export function noticeLong(min: number): string {
  if (min % 1440 === 0) return min === 1440 ? '1 dia antes' : `${min / 1440} dias antes`
  if (min % 60 === 0) return min === 60 ? '1 hora antes' : `${min / 60} horas antes`
  return `${min} minutos antes`
}

/** "3 h 30 min" a partir de minutos. */
export function spanLabel(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} ${h === 1 ? 'hora' : 'horas'}` : `${h} h ${m} min`
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

export function initials(name: string): string {
  const p = name.trim().split(/\s+/)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : (p[0]?.[1] ?? ''))).toUpperCase()
}

export function avatarSrc(url: string | null): string | null {
  return url && /^(https:\/\/|data:image\/)/.test(url) ? url : null
}

/** Mesmas regras do back (validateProConfig), para avisar antes do envio. */
export function localError(input: PxhInput, active: boolean, limits: PxhLimits): string | null {
  if (input.floorTime && input.floorTime < limits.floorMin) return `O horário mais cedo precisa ser a partir de ${limits.floorMin}.`
  if (input.ceilTime && input.ceilTime > limits.ceilMax) return `O horário mais tarde vai no máximo até ${limits.ceilMax}.`
  if (input.floorTime && input.ceilTime && input.floorTime >= input.ceilTime) return 'O horário mais cedo precisa ser antes do mais tarde.'
  if (active && (input.dates.length === 0 || (!input.floorTime && !input.ceilTime))) {
    return 'Para ligar, escolha ao menos um dia e um horário mais cedo ou mais tarde.'
  }
  return null
}
