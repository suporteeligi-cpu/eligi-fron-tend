// src/features/reports/components/PanelStatus.tsx
// @eligi:rpt-panelstatus - estado de painel mensal sem dado: carregando ou erro com "Tentar de novo".
'use client'

import type { PanelError } from '../hooks/useReportData'

export default function PanelStatus({ error, onRetry }: { error: PanelError | null; onRetry: () => void }) {
  if (!error) {
    return (
      <div aria-busy="true" style={{ padding: 40, textAlign: 'center', color: '#8a8a93', fontSize: 14 }}>
        Carregando…
      </div>
    )
  }
  const owner = error.code === 'REPORTS_OWNER_ONLY'
  return (
    <div role="alert" style={{ padding: '32px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <span style={{ fontSize: 14, color: '#4b4b52', maxWidth: 360 }}>{error.message}</span>
      {!owner && (
        <button
          type="button"
          onClick={onRetry}
          style={{ minHeight: 44, padding: '0 18px', borderRadius: 12, border: '.5px solid rgba(17,17,20,.15)', background: '#fff', color: '#111114', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
        >
          Tentar de novo
        </button>
      )}
    </div>
  )
}
