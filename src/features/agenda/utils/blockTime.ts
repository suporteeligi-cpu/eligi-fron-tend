// src/features/agenda/utils/blockTime.ts
// @eligi:block-time - horarios do bloqueio no MESMO passo da grade (dez/2026).
// Antes a grade andava de 5 em 5 min e os selects de 15 em 15: clicar em 10:05
// abria o select mostrando 00:00 (valor fora da lista) e o salvo nao batia com a tela.
import { SLOT_STEP } from '../constants'
import { toMinutes, minutesToTime } from './time'
import type { AgendaBooking } from '../types' // @eligi:bg-btime-import

const DAY_END_MIN = 24 * 60

function stepList(): string[] {
  const out: string[] = []
  for (let m = 0; m < DAY_END_MIN; m += SLOT_STEP) out.push(minutesToTime(m))
  return out
}

const BASE = stepList()

function withValue(list: string[], value: string): string[] {
  if (!/^\d{2}:\d{2}$/.test(value) || list.includes(value)) return list
  return [...list, value].sort((a, b) => toMinutes(a) - toMinutes(b))
}

/** Inicio: passo da grade + o valor atual (bloqueio antigo fora do passo nunca some). */
export function blockStartOptions(current: string): string[] {
  return withValue(BASE, current)
}

/** Fim: tudo depois do inicio, ate 24:00, + o valor atual se ainda for valido. */
export function blockEndOptions(start: string, current: string): string[] {
  const s = toMinutes(start)
  const list = [...BASE, minutesToTime(DAY_END_MIN)].filter(t => toMinutes(t) > s)
  return toMinutes(current) > s ? withValue(list, current) : list
}

/** Fim sugerido: +60 min, sem passar de 24:00. */
export function nextBlockEnd(start: string): string {
  return minutesToTime(Math.min(toMinutes(start) + 60, DAY_END_MIN))
}

// @eligi:block-nudge - botoes -15/+15 das placas do modal (dez/2026, direcao B).
export const BLOCK_NUDGE_MIN = 15

/** Move inicio ou fim em `delta` min. Inicio que alcanca o fim empurra o fim (+60, como no select). */
export function nudgeBlock(start: string, end: string, which: 'start' | 'end', delta: number): { start: string; end: string } {
  const s = toMinutes(start)
  const e = toMinutes(end)
  if (which === 'start') {
    const ns = Math.max(0, Math.min(DAY_END_MIN - SLOT_STEP, s + delta))
    const nsTime = minutesToTime(ns)
    return { start: nsTime, end: e > ns ? end : nextBlockEnd(nsTime) }
  }
  const ne = Math.max(s + SLOT_STEP, Math.min(DAY_END_MIN, e + delta))
  return { start, end: minutesToTime(ne) }
}

/** Quais botoes de ajuste ainda mudam alguma coisa. */
export function nudgeLimits(start: string, end: string) {
  const s = toMinutes(start)
  const e = toMinutes(end)
  return {
    startDown: s > 0,
    startUp:   s < DAY_END_MIN - SLOT_STEP,
    endDown:   e - s > SLOT_STEP,
    endUp:     e < DAY_END_MIN,
  }
}

/** 60 -> "1h", 45 -> "45 min", 90 -> "1h30". */
export function blockDurationLabel(start: string, end: string): string {
  const m = Math.max(0, toMinutes(end) - toMinutes(start))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r} min`
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`
}

// @eligi:bg-conflicts - clientes marcados dentro do bloqueio (so aviso; a agenda aceita sobrepor)
export function blockConflicts(bookings: AgendaBooking[], professionalId: string, start: string, end: string): AgendaBooking[] {
  const s = toMinutes(start)
  const e = toMinutes(end)
  return bookings.filter(b =>
    b.professionalId === professionalId &&
    b.status !== 'CANCELED' &&
    toMinutes(b.start) < e && toMinutes(b.end) > s)
}
