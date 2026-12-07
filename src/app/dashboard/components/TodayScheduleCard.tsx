'use client'
// src/app/dashboard/components/TodayScheduleCard.tsx
// @eligi:vg-a-dia - "Seu dia" da Visao geral, direcao A (dez/2026).
// Lista do dia: o ultimo que ja passou (apagado), o proximo em verde e os
// seguintes. Traco com a cor do servico, selo "link" para quem marcou online.
// Sem relogio no render: passou ou nao vem do back (`isPast`).
// A API so manda a CONTAGEM de amanha; o card nao inventa nome nem horario.

import Link from 'next/link'
import { ChevronRight, Sun } from 'lucide-react'
import type { TodayScheduleItem } from '@/features/dashboard/types'
import { VG } from '../vgStyles'

const MAX_NEXT = 5

interface Props {
  items:         TodayScheduleItem[]
  tomorrowCount: number
}

function plural(n: number, s: string, p: string) { return n === 1 ? s : p }

export default function TodayScheduleCard({ items, tomorrowCount }: Props) {
  const past    = items.filter(i => i.isPast)
  const pending = items.filter(i => !i.isPast)
  const shown   = [...past.slice(-1), ...pending.slice(0, MAX_NEXT)]
  const later   = Math.max(0, pending.length - MAX_NEXT)
  const nextId  = pending[0]?.id

  const tail = [
    later > 0 ? `+ ${later} mais tarde` : null,
    `amanhã: ${tomorrowCount > 0 ? `${tomorrowCount} ${plural(tomorrowCount, 'marcado', 'marcados')}` : 'nada marcado ainda'}`,
  ].filter(Boolean).join(' · ')

  return (
    <section className="vg-card" style={{ padding: '16px 20px' }} aria-labelledby="vg-dia-t">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div className="vg-eye" id="vg-dia-t">
          Seu dia{pending.length > 0 ? ` · ${pending.length} pela frente` : ''}
        </div>
        <Link href="/dashboard/agenda" className="vg-link" style={{ textDecoration: 'none' }}>
          Abrir agenda <ChevronRight size={16} aria-hidden />
        </Link>
      </div>

      {shown.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0 6px' }}>
          <span aria-hidden style={{ width: 44, height: 44, borderRadius: 12, background: VG.TRACK, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Sun size={20} color={VG.FAINT} />
          </span>
          <span>
            <b style={{ display: 'block', fontSize: 15 }}>Agenda livre hoje</b>
            <span style={{ display: 'block', fontSize: 13, color: VG.FAINT, marginTop: 2 }}>
              {tomorrowCount > 0
                ? `${tomorrowCount} ${plural(tomorrowCount, 'cliente marcado', 'clientes marcados')} para amanhã.`
                : 'Nada marcado para amanhã ainda. Vale divulgar o seu link.'}
            </span>
          </span>
        </div>
      ) : (
        <>
          <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0 }}>
            {shown.map(b => {
              const isNext = b.id === nextId
              const done = b.status === 'COMPLETED'
              return (
                <li key={b.id} className={`vg-row${b.isPast ? ' vg-past' : ''}`}>
                  <span className="vg-num vg-time">{b.time}</span>
                  <span aria-hidden className="vg-bar" style={{ background: b.serviceColor ?? VG.CMP }} />
                  <span className="vg-who">
                    <b>
                      {b.client}
                      {b.isOnline && (
                        <span className="vg-pill" style={{ marginLeft: 6, fontSize: 11, padding: '1px 7px', background: '#f5f3ff', color: '#6d28d9', display: 'inline-flex', verticalAlign: 'middle' }}>link</span>
                      )}
                    </b>
                    <span>{b.service}{b.professional ? ` · ${b.professional}` : ''}</span>
                  </span>
                  {isNext ? (
                    <span className="vg-pill" style={{ background: VG.GREEN_BG, color: VG.GREEN_INK, flexShrink: 0 }}>Próximo</span>
                  ) : done ? (
                    <span className="vg-pill" style={{ background: VG.TRACK, color: VG.MUTED, flexShrink: 0 }}>Feito</span>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <div style={{ fontSize: 13, color: VG.FAINT, marginTop: 4 }}>{tail}</div>
        </>
      )}
    </section>
  )
}
