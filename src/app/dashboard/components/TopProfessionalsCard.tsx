'use client'
// src/app/dashboard/components/TopProfessionalsCard.tsx
// @eligi:vg-a-equipe - "Quem mais vendeu" da Visao geral, direcao A (dez/2026).
// Barra verde no primeiro, verde claro nos outros (mesmo verde do grafico).
// Saiu o podio ouro/prata/bronze: tres cores a mais competindo na tela.
// Mantem a foto real pelo <ProfAvatar> da agenda (decisao <img> ja tomada la).

import ProfAvatar from '@/features/agenda/components/shared/ProfAvatar'
import type { DashboardPeriod, TopProfessional } from '@/features/dashboard/types'
import { fmtBRL } from '@/features/dashboard/utils/format'
import { VG } from '../vgStyles'

const TITLE: Record<DashboardPeriod, string> = {
  today: 'Quem mais vendeu hoje',
  '7d':  'Quem mais vendeu em 7 dias',
  '30d': 'Quem mais vendeu em 30 dias',
}

interface Props {
  professionals: TopProfessional[]
  period:        DashboardPeriod
}

export default function TopProfessionalsCard({ professionals, period }: Props) {
  const max = Math.max(1, ...professionals.map(p => p.revenue))

  return (
    <section className="vg-card" style={{ padding: '16px 20px' }} aria-labelledby="vg-top-t">
      <div className="vg-eye" id="vg-top-t">{TITLE[period]}</div>
      {professionals.length === 0 ? (
        <p style={{ margin: '14px 0 6px', fontSize: 14, color: VG.FAINT }}>
          Ninguém fechou venda {period === 'today' ? 'hoje' : 'no período'} ainda.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {professionals.map((p, i) => (
            <li key={p.professionalId} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <ProfAvatar name={p.name} avatarUrl={p.avatarUrl ?? 'color:#4b4b52'} size={32} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}>
                  <b style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{p.name}</b>
                  <span className="vg-num" style={{ fontWeight: 600, flexShrink: 0 }}>{fmtBRL(p.revenue)}</span>
                </span>
                <span aria-hidden style={{ display: 'block', height: 6, borderRadius: 3, background: VG.TRACK, marginTop: 6, overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: `${Math.max(4, (p.revenue / max) * 100)}%`, borderRadius: 3, background: i === 0 ? VG.GREEN : VG.GREEN_SOFT }} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
