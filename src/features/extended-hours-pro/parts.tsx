// src/features/extended-hours-pro/parts.tsx
// @eligi:pxh-fe-parts — pecas pequenas: foto e a barra do dia (mais cedo / normal / mais tarde).
import { avatarSrc, hhmmToMin, initials, type PxhProfessional } from './api'

export function PxAvatar({ p, fire }: { p: Pick<PxhProfessional, 'name' | 'avatarUrl'>; fire?: boolean }) {
  const src = avatarSrc(p.avatarUrl)
  return (
    <span className={`px-av${fire ? ' fire' : ''}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : initials(p.name)}
    </span>
  )
}

/**
 * Barra proporcional do dia. Partes com 0 minutos somem. Sem janela normal
 * (folga no dia de referencia) a barra nao aparece.
 */
export function PxDayBar({
  window, floor, ceil,
}: { window: { start: string; end: string } | null; floor: string | null; ceil: string | null }) {
  if (!window) return null
  const s = hhmmToMin(window.start)
  const e = hhmmToMin(window.end)
  const early = floor ? Math.max(0, s - hhmmToMin(floor)) : 0
  const late = ceil ? Math.max(0, hhmmToMin(ceil) - e) : 0
  const norm = Math.max(1, e - s)
  return (
    <div className="px-bar px-num" aria-hidden>
      {early > 0 && <span className="early" style={{ flex: early }}>{floor}</span>}
      <span className="norm" style={{ flex: norm }}>{window.start} a {window.end}</span>
      {late > 0 && <span className="late" style={{ flex: late }}>{ceil}</span>}
    </div>
  )
}
