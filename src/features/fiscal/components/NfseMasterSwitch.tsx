'use client'
// @eligi:fis-master-v2 — liga/desliga da emissão automática. Confirmação na
// própria tela (FisConfirm), sem window.confirm e sem botão vermelho:
// ligar é verde (algo bom), desligar é preto.

import { useState } from 'react'
import { Power, ShieldCheck, TriangleAlert } from 'lucide-react'
import api from '@/shared/lib/apiClient'
import type { NfseEmissionState } from '../types'
import { apiErrorMessage } from '../utils'
import { btnGood, btnLight, fill, font, pill } from '../ui'
import FisConfirm from './FisConfirm'

interface Props {
  state: NfseEmissionState
  onChanged: () => void
}

export default function NfseMasterSwitch({ state, onChanged }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const real = state.ambienteProducao
  const proximo = !state.ativa

  const apply = () => {
    setBusy(true)
    setError(null)
    api
      .put('/fiscal/emission-state', { ativa: proximo })
      .then(() => {
        setAsking(false)
        onChanged()
      })
      .catch((err: unknown) => setError(apiErrorMessage(err)))
      .finally(() => setBusy(false))
  }

  return (
    <div
      style={{
        background: state.ativa ? pill.ok.background : '#fff',
        border: `1px solid ${state.ativa ? '#bbf7d0' : fill.line}`,
        borderRadius: 20,
        padding: '14px 18px',
        marginBottom: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            background: state.ativa ? '#15803d' : '#f1f1f4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Power size={19} color={state.ativa ? '#fff' : '#6b6b73'} aria-hidden="true" />
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontFamily: font.display, fontSize: 16, fontWeight: 700, color: '#111114' }}>
            {state.ativa ? 'Emissão automática ligada' : 'Emissão automática desligada'}
          </div>
          <div style={{ fontSize: 13, color: '#4b4b52', lineHeight: 1.45, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
            {real ? <ShieldCheck size={14} color="#0f6e56" aria-hidden="true" /> : <TriangleAlert size={14} color="#b45309" aria-hidden="true" />}
            {real ? 'Notas com validade fiscal.' : 'Modo de teste: as notas não têm validade fiscal.'}
            {state.ativa ? ' Toda venda com serviço gera nota.' : ' Nenhuma venda gera nota.'}
          </div>
        </div>
        <button
          onClick={() => setAsking(true)}
          disabled={busy}
          style={state.ativa ? btnLight : btnGood}
        >
          {state.ativa ? 'Desligar' : 'Ligar emissão'}
        </button>
      </div>

      {error && <div style={{ fontSize: 13, color: pill.bad.color, marginTop: 10 }}>{error}</div>}

      <FisConfirm
        open={asking}
        busy={busy}
        tone={proximo ? 'good' : 'dark'}
        title={proximo ? 'Ligar a emissão automática?' : 'Desligar a emissão de notas?'}
        confirmLabel={proximo ? 'Ligar' : 'Desligar'}
        onConfirm={apply}
        onCancel={() => setAsking(false)}
      >
        {proximo ? (
          real ? (
            <>
              Toda venda com serviço fechada no caixa vai gerar uma NFS-e válida, por qualquer pessoa da equipe. Nota emitida por
              engano só se cancela na prefeitura, com processo e concordância do cliente. Você é o responsável por esta ativação.
            </>
          ) : (
            <>Toda venda com serviço vai gerar nota. Sua conta ainda está em modo de teste: as notas não têm validade fiscal.</>
          )
        ) : (
          <>Nenhuma venda vai gerar nota até você ligar de novo. A emissão pode ser obrigatória no seu município.</>
        )}
      </FisConfirm>
    </div>
  )
}
