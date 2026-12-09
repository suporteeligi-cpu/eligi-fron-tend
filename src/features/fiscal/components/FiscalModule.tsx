// src/features/fiscal/components/FiscalModule.tsx
'use client'

import { inkLight } from '@/shared/theme'
import { font } from '../ui'
import { useFiscal } from '../hooks/useFiscal'
import FiscalPaywall from './FiscalPaywall'
import FiscalCentral from './FiscalCentral'


export default function FiscalModule() {
  const { overview, billing, loading, error, refetch } = useFiscal()

  return (
    <div className="fis-page">
      <style>{`
.fis-page{max-width:1180px;margin:0 auto;padding:0 0 24px} /* @eligi:fis-sem-topo-duplo */
.fis-grid-charts{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:14px;margin-bottom:14px}
.fis-grid-insights{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:14px;margin-bottom:14px}
.fis-card-pad{padding:26px 28px}
.fis-row{display:flex;justify-content:space-between;gap:14px}
.fis-row>*{min-width:0}
@media (max-width:640px){
  .fis-grid-charts,.fis-grid-insights{grid-template-columns:minmax(0,1fr);gap:12px}
  .fis-card-pad{padding:18px 16px}
  .fis-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .fis-mo{font-size:9px!important;letter-spacing:0!important}
}
`}</style>
      {/* @eligi:fis-head-v2 — sem o ícone vermelho: o vermelho é só sinal de recusa */}
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ fontFamily: font.display, fontSize: 30, fontWeight: 700, letterSpacing: '-0.03em', color: '#111114', margin: 0, lineHeight: 1.1 }}>
          Notas Fiscais
        </h1>
        <p style={{ fontSize: 13.5, color: '#4b4b52', margin: '4px 0 0' }}>NFS-e no padrão nacional</p>
      </div>

      {loading && (
        <div aria-busy="true" style={{ display: 'grid', gap: 12 }}>
          <div style={{ height: 180, borderRadius: 20, background: '#ececf0' }} />
          <div style={{ height: 320, borderRadius: 20, background: '#ececf0' }} />
        </div>
      )}

      {!loading && error && (
        <div
          style={{
            background: inkLight.bad.bg,
            border: `1px solid ${inkLight.bad.border}`,
            borderRadius: 14,
            padding: 18,
            fontSize: 13.5,
            color: inkLight.bad.text,
          }}
        >
          {error}{' '}
          <button
            onClick={refetch}
            style={{
              background: 'none',
              border: 'none',
              color: inkLight.strong,
              textDecoration: 'underline',
              minHeight: 44,
              cursor: 'pointer',
              fontSize: 13.5,
              fontFamily: 'inherit',
            }}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!loading && !error && !billing.nfseAddon && (
        <FiscalPaywall hasSubscription={billing.hasSubscription} onActivated={refetch} />
      )}

      {!loading && !error && billing.nfseAddon && overview && (
        <FiscalCentral overview={overview} onChanged={refetch} />
      )}
    </div>
  )
}
