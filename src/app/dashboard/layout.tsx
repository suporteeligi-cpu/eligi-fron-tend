'use client'
// src/app/dashboard/layout.tsx

import { ReactNode, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'

import AppNavbar from '@/app/components/navigation/AppNavbar'
import { DASHBOARD_ROLES } from '@/app/components/navigation/navigation.config'
import { resolveAccessRedirect } from '@/app/components/navigation/routeAccess'
import Sidebar from '@/app/components/navigation/Sidebar'
import CommandPalette from '@/app/components/search/CommandPalette'
import BillingGuard from './components/BillingGuard'
import AnnouncementModal from './components/AnnouncementModal' // @eligi:announcement-module
import { logoutRequest } from '@/lib/auth.api' // @eligi:staff-sem-vinculo-import
import HelpWidget from '@/features/help/HelpWidget' // @eligi:help-mount-import

const NAVBAR_HEIGHT = 104

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading, authError } = useAuth()
  const router   = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    // @eligi:onb-welcome-redirect — o Raio-X (/comece) chega em
    // /dashboard?welcome=express&loss=N: leva pra tela de boas-vindas.
    if (pathname === '/dashboard') {
      const params = new URLSearchParams(window.location.search)
      if (params.get('welcome') === 'express') {
        router.replace(`/bem-vindo?origem=raiox&perda=${encodeURIComponent(params.get('loss') ?? '')}`)
        return
      }
    }

    // !user → o useAuth é dono do redirect de auth (hard nav no caso 'expired');
    // não redirecionamos aqui pra não ricochetear no estado 'offline'.

    // Role não reconhecido → volta pro login
    if (!loading && user && !DASHBOARD_ROLES.includes(user.role as never)) {
      router.replace('/login')
    }

    // Owner que ainda não concluiu o onboarding → wizard
    if (!loading && user && user.role === 'BUSINESS_OWNER' && !user.onboardingDone) {
      router.replace('/onboarding')
      return
    }

    // Gate retroativo: SOLO que concluiu mas nunca decidiu fixo/domicilio
    if (!loading && user && user.role === 'BUSINESS_OWNER' && user.onboardingDone &&
        user.journeyType === 'SOLO' && user.serviceMode == null &&
        pathname !== '/definir-atendimento') { // @eligi:onb-gate-definir — a rota antiga nao existia (loop)
      router.replace('/definir-atendimento')
      return
    }

    // Autorização por cargo (SSOT em routeAccess) — cobre TODOS os cargos, não só BASIC_STAFF.
    // Rota proibida → "Acesso negado" (com a origem); /dashboard raiz → agenda (landing).
    if (!loading && user) {
      const redirect = resolveAccessRedirect(user.role, pathname)
      if (redirect) {
        router.replace(redirect)
        return
      }
    }
  }, [user, loading, router, pathname])

  useEffect(() => {
    document.body.classList.add('eligi-dashboard')
    return () => { document.body.classList.remove('eligi-dashboard') }
  }, [])

  // Anti-flash: enquanto redireciona por falta de acesso, não pinta o dashboard.
  if (loading || (user && resolveAccessRedirect(user.role, pathname) !== null)) {
    return null
  }

  if (!user) {
    // Backend indisponível (cold start / queda): a sessão pode estar viva.
    // Não manda pro login — só oferece re-tentar.
    if (authError === 'offline') {
      return (
        <div style={centerStyle}>
          <div style={unauthorizedCard}>
            <h1 style={{ marginBottom: 12 }}>Sem conexão com o servidor</h1>
            <p style={{ opacity: 0.7, marginBottom: 20 }}>
              Não foi possível conectar agora. Sua sessão continua ativa — tente de novo.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button onClick={() => window.location.reload()} style={loginButton}>Tentar de novo</button>
              <button onClick={() => { window.location.href = '/login?reauth=1' }} style={secondaryButton}>Fazer login</button>
            </div>
          </div>
        </div>
      )
    }

    // Sessão expirada: o useAuth já limpou o cookie e fez hard nav. Este card
    // é fallback — o botão usa hard nav (router.push ricochetearia no middleware).
    return (
      <div style={centerStyle}>
        <div style={unauthorizedCard}>
          <h1 style={{ marginBottom: 12 }}>Sessão expirada</h1>
          <p style={{ opacity: 0.7, marginBottom: 20 }}>Sua sessão terminou. Faça login novamente.</p>
          <button onClick={() => { window.location.href = '/login?reauth=1' }} style={loginButton}>Fazer login</button>
        </div>
      </div>
    )
  }

  // @eligi:staff-sem-vinculo — conta de equipe sem estabelecimento (convite
  // antigo, acesso revogado). Antes toda tela chamava a API e dava erro; agora
  // a pessoa entende o que houve e o que fazer. Dono/afiliado nunca caem aqui.
  if (user.role !== 'BUSINESS_OWNER' && user.role !== 'AFFILIATE' && !user.businessId && !user.professionalId) {
    const sair = async () => {
      try { await logoutRequest() } catch { /* sessao ja pode estar morta */ }
      document.cookie = 'userRole=;path=/;max-age=0'
      window.location.href = '/login'
    }
    return (
      <div style={centerStyle}>
        <div style={unauthorizedCard}>
          <h1 style={{ marginBottom: 12 }}>Você ainda não está em uma equipe</h1>
          <p style={{ opacity: 0.75, marginBottom: 20, lineHeight: 1.5 }}>
            Sua conta ({user.email}) existe, mas não está ligada a nenhum estabelecimento.
            Peça ao dono para enviar um convite para este e-mail e abra o link do convite.
          </p>
          <button onClick={sair} style={loginButton}>Sair</button>
        </div>
      </div>
    )
  }

  // Owner incompleto: não renderiza o dashboard, só segura enquanto redireciona
  if (user.role === 'BUSINESS_OWNER' && !user.onboardingDone) {
    return (
      <div style={centerStyle}>
        <style>{`@keyframes eligi-spin { to { transform: rotate(360deg); } }`}</style>
        <div style={spinnerStyle} />
      </div>
    )
  }

  return (
    <BillingGuard>
      <AnnouncementModal />{/* @eligi:announcement-module */}
      <AppNavbar />
      <Sidebar />

      <main style={{
        marginTop: `${NAVBAR_HEIGHT}px`,
        marginLeft: 'var(--sidebar-width, 64px)',
        minHeight: `calc(100dvh - ${NAVBAR_HEIGHT}px)`,
        padding: '32px',
        paddingBottom: 'calc(32px + var(--bottom-nav-h, 0px))',
        transition: 'margin-left 260ms cubic-bezier(.22,1,.36,1)', // @eligi:sb-push-main — mesmo ritmo do menu
        position: 'relative',
      }}>
        {children}
      </main>

      <CommandPalette />
      {/* @eligi:help-mount */}
      <HelpWidget userName={user.name} role={user.role} businessName={user.businessName} />
    </BillingGuard>
  )
}

const centerStyle: React.CSSProperties = {
  minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
}
const spinnerStyle: React.CSSProperties = {
  width: 40, height: 40, borderRadius: '50%',
  border: '3px solid rgba(220,38,38,0.15)', borderTop: '3px solid #dc2626',
  animation: 'eligi-spin 0.9s linear infinite',
}
const unauthorizedCard: React.CSSProperties = {
  background: '#ffffff', padding: '40px', borderRadius: '20px',
  boxShadow: '0 20px 40px rgba(0,0,0,0.08)', textAlign: 'center', maxWidth: '400px',
}
const loginButton: React.CSSProperties = {
  background: '#dc2626', color: '#ffffff', border: 'none',
  padding: '12px 24px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600,
}
const secondaryButton: React.CSSProperties = {
  background: 'transparent', color: '#dc2626', border: '1px solid #dc2626',
  padding: '12px 24px', borderRadius: '12px', cursor: 'pointer', fontWeight: 600,
}