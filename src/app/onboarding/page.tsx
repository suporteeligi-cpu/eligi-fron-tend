'use client'
// src/app/onboarding/page.tsx
// @eligi:onb-v2-page — onboarding curto (dez/2026): 2 telas.
//   1. O que voce faz (segmento)     2. Nome + link ao vivo + equipe + aceite
// Uma chamada (POST /onboarding/express) cria o negocio pronto: horario,
// servicos do segmento, profissional do dono e aceite. Precos, endereco e
// assinatura viram a Missao de lancamento no painel.
//
// O rascunho fica no sessionStorage: recarregar ou voltar nao perde nada
// (era o bug F1 do wizard antigo, que guardava tudo so em memoria).

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getMe, logoutRequest } from '@/lib/auth.api'
import ConfirmDialog from '@/shared/components/ConfirmDialog'
import { getApiError } from '@/features/agenda/utils/api-error'
import SegmentStep from '@/features/onboarding/components/SegmentStep'
import NameStep from '@/features/onboarding/components/NameStep'
import { expressOnboarding } from '@/features/onboarding/onboarding.api'
import { isSegment, type Segment } from '@/features/onboarding/segments'
import { OBX_VARS } from '@/features/onboarding/obxVars'
import '@/features/onboarding/onboarding-v2.css'

const DRAFT_KEY = 'eligi:onboarding:v2'

type Step = 'segment' | 'name'

interface Draft {
  step: Step
  segment: Segment | null
  name: string
  hasTeam: boolean
}

const EMPTY: Draft = { step: 'segment', segment: null, name: '', hasTeam: false }

function readDraft(): Draft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<Draft>
    const segment = isSegment(p.segment) ? p.segment : null
    return {
      segment,
      step: p.step === 'name' && segment ? 'name' : 'segment',
      name: typeof p.name === 'string' ? p.name.slice(0, 80) : '',
      hasTeam: p.hasTeam === true,
    }
  } catch {
    return null
  }
}

function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // storage bloqueado: nada a limpar
  }
}

export default function OnboardingPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmExit, setConfirmExit] = useState(false)

  // Guarda: so o dono que ainda nao concluiu fica aqui. O rascunho salvo
  // (ou o nome de uma tentativa anterior) e restaurado na mesma passada.
  useEffect(() => {
    let alive = true
    async function run() {
      try {
        const me = await getMe()
        if (!alive) return
        if (me.onboardingDone || me.role !== 'BUSINESS_OWNER') {
          router.replace('/dashboard')
          return
        }
        const saved = readDraft()
        const next: Draft = saved ?? {
          ...EMPTY,
          name: me.businessName ?? '',
          hasTeam: me.journeyType === 'BUSINESS',
        }
        setDraft(next)
        setReady(true)
      } catch {
        if (alive) router.replace('/login')
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [router])

  useEffect(() => {
    if (!ready) return
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // aba privada / storage cheio: segue sem rascunho
    }
  }, [draft, ready])

  const patch = useCallback((p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p })), [])

  const handleSubmit = useCallback(async () => {
    if (submitting || !draft.segment) return
    setSubmitting(true)
    setError(null)
    try {
      await expressOnboarding({
        segment: draft.segment,
        displayName: draft.name.trim(),
        journeyType: draft.hasTeam ? 'BUSINESS' : 'SOLO',
        termsAccepted: true,
      })
      clearDraft()
      // Hard nav: o AuthContext do painel carrega o /auth/me uma vez; com
      // router.push ele seguiria achando que o onboarding nao terminou.
      window.location.assign('/bem-vindo')
    } catch (err) {
      const { status, code, message } = getApiError(err)
      if (code === 'ONBOARDING_ALREADY_DONE') {
        clearDraft()
        window.location.assign('/dashboard')
        return
      }
      setError(
        status !== undefined && status < 500 && message
          ? message
          : 'Não foi possível criar sua agenda agora. Confira a internet e tente de novo.',
      )
      setSubmitting(false)
    }
  }, [submitting, draft])

  const handleLogout = useCallback(async () => {
    clearDraft()
    try {
      await logoutRequest()
    } catch {
      // segue pro login mesmo se a chamada falhar
    }
    router.replace('/login')
  }, [router])

  if (!ready) {
    return (
      <div className="obx-root" style={{ ...OBX_VARS, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span role="status" aria-label="Carregando" className="obx-spin"
          style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid var(--obx-border)', borderTopColor: 'var(--obx-ink)' }} />
      </div>
    )
  }

  return (
    <main className="obx-root" style={OBX_VARS}>
      <div className="obx-shell">
        {draft.step === 'segment' || !draft.segment ? (
          <SegmentStep
            value={draft.segment}
            onChange={(segment) => patch({ segment })}
            onContinue={() => patch({ step: 'name' })}
            onLogout={() => setConfirmExit(true)}
          />
        ) : (
          <NameStep
            segment={draft.segment}
            name={draft.name}
            hasTeam={draft.hasTeam}
            submitting={submitting}
            error={error}
            onName={(name) => patch({ name })}
            onTeam={(hasTeam) => patch({ hasTeam })}
            onBack={() => {
              setError(null)
              patch({ step: 'segment' })
            }}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmExit}
        title="Sair da conta?"
        message="Seu cadastro ainda não foi concluído. É só entrar de novo para terminar."
        confirmLabel="Sair"
        cancelLabel="Continuar aqui"
        onConfirm={handleLogout}
        onCancel={() => setConfirmExit(false)}
      />
    </main>
  )
}
