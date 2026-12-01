// src/features/agenda/utils/layout.ts

import { AgendaBooking } from '../types'
import { toMinutes } from './time'

// @eligi:bg-layout-helpers - bloqueio na grade (dez/2026)
/** Prefixo dos bloqueios dentro do mapa de colunas (nao colide com id de booking). */
export const BLOCK_LAYOUT_PREFIX = 'blk:'

type LaneBlock = { id: string; startTime: string; endTime: string; kind?: 'BLOCK' | 'LUNCH' }

/** Bloqueios comuns entram na divisao de largura; almoco continua faixa inteira. */
export function blockLayoutItems(blocks: LaneBlock[]): { id: string; start: string; end: string }[] {
  return blocks
    .filter(b => b.kind !== 'LUNCH')
    .map(b => ({ id: BLOCK_LAYOUT_PREFIX + b.id, start: b.startTime, end: b.endTime }))
}

/** Recorta [inicio, fim) na janela visivel. null = nada visivel. */
export function clipToWindow(startMin: number, endMin: number, winStart: number, winEnd: number): { start: number; end: number } | null {
  const start = Math.max(startMin, winStart)
  const end   = Math.min(endMin, winEnd)
  return end > start ? { start, end } : null
}

/** Mesma conta de left/width dos cards de agendamento. */
export function laneOf(col: number, totalCols: number, pad: number): { left: string; width: string } {
  const frac = 1 / totalCols
  return {
    left:  `calc(${col * frac * 100}% + ${pad}px)`,
    width: `calc(${frac * 100}% - ${col === totalCols - 1 ? pad * 2 : pad}px)`,
  }
}

export function blockLane(layout: Map<string, { col: number; totalCols: number }>, block: LaneBlock, pad: number): { left: string; width: string } {
  if (block.kind === 'LUNCH') return { left: `${pad}px`, width: `calc(100% - ${pad * 2}px)` }
  const { col, totalCols } = layout.get(BLOCK_LAYOUT_PREFIX + block.id) ?? { col: 0, totalCols: 1 }
  return laneOf(col, totalCols, pad)
}

/**
 * Calcula posicionamento horizontal de bookings sobrepostos.
 * Retorna {col, totalCols} para cada booking.id — divide em N colunas
 * o mais "denso" grupo de sobreposições.
 */
// @eligi:bg-layout-generic - aceita agendamentos e bloqueios (qualquer item com id/start/end)
export function computeOverlapLayout<T extends { id: string; start: string; end: string }>(bookings: T[]): Map<string, { col: number; totalCols: number }> {
  const result = new Map<string, { col: number; totalCols: number }>()
  const sorted = [...bookings].sort((a, b) => toMinutes(a.start) - toMinutes(b.start))
  const groups: T[][] = [] // @eligi:bg-layout-groups

  for (const b of sorted) {
    let placed = false
    for (const g of groups) {
      const overlaps = g.some(x => toMinutes(b.start) < toMinutes(x.end) && toMinutes(b.end) > toMinutes(x.start))
      if (overlaps) {
        g.push(b)
        placed = true
        break
      }
    }
    if (!placed) groups.push([b])
  }

  for (const g of groups) {
    g.forEach((b, col) => result.set(b.id, { col, totalCols: g.length }))
  }
  return result
}

/**
 * Calcula as zonas fora do horário de funcionamento para overlay visual.
 * Retorna {preH, postTop, postH, closed} em px.
 */
export function computeOffHoursOverlay(opts: {
  workingHours: { open: boolean; startTime: string; endTime: string } | undefined
  startMin:     number
  endHour:      number
  totalH:       number
  pxPerMin:     number
}): { preH: number; postTop: number; postH: number; closed: boolean } {
  const { workingHours, startMin, endHour, totalH, pxPerMin } = opts
  const closed = !!workingHours && !workingHours.open
  const wStart = workingHours?.open ? toMinutes(workingHours.startTime) : startMin
  const wEnd   = workingHours?.open ? toMinutes(workingHours.endTime)   : endHour * 60
  const preH    = Math.max(0, (wStart - startMin) * pxPerMin)
  const postTop = Math.max(0, (wEnd   - startMin) * pxPerMin)
  const postH   = Math.max(0, totalH - postTop)
  return { preH, postTop, postH, closed }
}

/**
 * Segmentos (em coords LOCAIS do card) onde o card invade o off-hours do
 * profissional — usado pra marcar levemente que ele está atendendo fora do
 * horário dele. Recebe a geometria já calculada por computeOffHoursOverlay.
 */
export function cardOffHoursSegments(opts: {
  top: number; height: number; preH: number; postTop: number; closed: boolean
}): { top: number; height: number }[] {
  const { top, height, preH, postTop, closed } = opts
  if (closed) return [{ top: 0, height }]
  const segs: { top: number; height: number }[] = []
  const bot = top + height
  if (top < preH) {
    const h = Math.min(bot, preH) - top
    if (h > 0) segs.push({ top: 0, height: h })
  }
  if (bot > postTop) {
    const segTop = Math.max(top, postTop) - top
    const h = bot - Math.max(top, postTop)
    if (h > 0) segs.push({ top: segTop, height: h })
  }
  return segs
}

/**
 * Deduplica bookings por id mantendo a primeira ocorrência.
 */
export function uniqueBookings(bookings: AgendaBooking[]): AgendaBooking[] {
  const seen = new Set<string>()
  return bookings.filter(b => {
    if (seen.has(b.id)) return false
    seen.add(b.id)
    return true
  })
}
