'use client'
// src/features/extended-hours-pro/agenda.tsx
// @eligi:pxh-fe-rail — Modo Dezembro na grade da agenda (direcao B "Trilho de fogo").
// O /agenda/day manda `extended` por profissional com as faixas do dia (antes e
// depois do horario). A janela fica BRANCA (da para encaixar): um trilho laranja
// fino na borda da coluna marca o trecho e o selo da chama fica onde a fila comeca.
import { Flame } from 'lucide-react'
import { brand } from '@/shared/brand.generated'
import { toMinutes } from '@/features/agenda/utils/time'

const XH = brand.extendedHours

export type ExtendedBand = { from: string; until: string }
export type ExtendedBands = { early: ExtendedBand | null; late: ExtendedBand | null }
type WorkingHours = { open: boolean; startTime: string; endTime: string }

/** Minutos que a grade precisa mostrar para a janela estendida caber inteira. */
export function extendedMinutes(pros: { extended?: ExtendedBands | null }[]): number[] {
  const out: number[] = []
  for (const p of pros) {
    if (p.extended?.early) out.push(toMinutes(p.extended.early.from))
    if (p.extended?.late) out.push(toMinutes(p.extended.late.until))
  }
  return out
}

/**
 * Horario usado nas listras de fora do horario: a janela estendida conta como
 * aberta (sem listra, sem marca vermelha no card que caiu nela). Fechado continua fechado.
 */
export function withExtended(wh: WorkingHours | null | undefined, ext: ExtendedBands | null | undefined): WorkingHours | undefined {
  if (!wh) return undefined
  if (!ext || !wh.open) return wh
  return {
    open: true,
    startTime: ext.early && toMinutes(ext.early.from) < toMinutes(wh.startTime) ? ext.early.from : wh.startTime,
    endTime: ext.late && toMinutes(ext.late.until) > toMinutes(wh.endTime) ? ext.late.until : wh.endTime,
  }
}

const hourLabel = (hhmm: string) => (hhmm.endsWith(':00') ? `${hhmm.slice(0, 2)}h` : hhmm)

/** "06h às 23h" / "desde 06h" / "até 23h" para o cabeçalho e o leitor de tela. */
export function extendedLabel(ext: ExtendedBands | null | undefined): string | null {
  if (!ext) return null
  if (ext.early && ext.late) return `${hourLabel(ext.early.from)} às ${hourLabel(ext.late.until)}`
  if (ext.early) return `desde ${hourLabel(ext.early.from)}`
  if (ext.late) return `até ${hourLabel(ext.late.until)}`
  return null
}

/** Selo redondo da chama (mesmo do link publico e do horario na fila). */
export function FlameCoin({ size = 16, ring = true }: { size?: number; ring?: boolean }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: '50%', background: XH.flame,
        boxShadow: ring ? '0 0 0 2px #fff' : undefined, flexShrink: 0,
      }}
    >
      <Flame size={Math.round(size * 0.62)} color="#fff" strokeWidth={2.6} />
    </span>
  )
}

/** Selo no canto da foto de quem tem o modo no dia. */
export function AvatarFlame({ extended, size = 14 }: { extended?: ExtendedBands | null; size?: number }) {
  if (!extended) return null
  return (
    <span style={{ position: 'absolute', right: -3, bottom: -3, display: 'inline-flex', pointerEvents: 'none' }}>
      <FlameCoin size={size} />
    </span>
  )
}

/**
 * Trilho de fogo dentro do corpo da coluna (position: relative). Fica embaixo dos
 * cards e nao recebe clique: tocar no horario continua abrindo o menu de sempre.
 */
export function ExtendedRail({ extended, startMin, endMin, pxPerMin, zIndex, compact = false }: {
  extended?: ExtendedBands | null
  startMin: number
  endMin: number
  pxPerMin: number
  zIndex: number
  /** colunas estreitas: so o trilho e o selo, sem o texto */
  compact?: boolean
}) {
  if (!extended) return null
  const segs: { key: string; s: number; e: number; side: 'early' | 'late'; text: string }[] = []
  if (extended.early) segs.push({ key: 'e', s: toMinutes(extended.early.from), e: toMinutes(extended.early.until), side: 'early', text: `fila desde ${hourLabel(extended.early.from)}` })
  if (extended.late) segs.push({ key: 'l', s: toMinutes(extended.late.from), e: toMinutes(extended.late.until), side: 'late', text: `fila até ${hourLabel(extended.late.until)}` })
  return (
    <>
      {segs.map((g) => {
        const s = Math.max(g.s, startMin)
        const e = Math.min(g.e, endMin)
        if (e <= s) return null
        const top = (s - startMin) * pxPerMin
        const height = (e - s) * pxPerMin
        // o selo fica onde a fila comeca: no fim do horario (depois) ou na abertura (antes)
        const anchor = g.side === 'late' ? top : top + height
        return (
          <div key={g.key} aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex, pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', left: 0, width: 3, top, height, background: XH.flame, borderRadius: g.side === 'late' ? '0 0 3px 0' : '0 3px 0 0' }} />
            <div style={{
              position: 'absolute', left: 3, top: g.side === 'late' ? anchor + 4 : anchor - 20,
              display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap',
            }}>
              <FlameCoin size={16} />
              {!compact && (
                <span style={{
                  font: `600 10px/1 var(--font-mono, ui-monospace, monospace)`, color: XH.ink,
                  background: 'rgba(255,255,255,.92)', padding: '3px 5px', borderRadius: 5,
                }}>
                  {g.text}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </>
  )
}
