'use client'
// src/app/dashboard/page.tsx
// @eligi:vg-a-page — Visao geral, direcao A "Hoje primeiro" (dez/2026), com o
// botao Novo agendamento em grafite da direcao C. Canvas: "Eligi · Visao geral
// — 3 direcoes". Duas colunas no computador (>=1024px): esquerda = quanto entrou
// + seu dia; direita = precisa de voce, numeros do dia e quem mais vendeu.
// No celular uma coluna so, nessa ordem: quanto entrou, precisa de voce, seu
// dia, numeros, equipe (order via display:contents).
// Historico: @eligi:cockpit-v1 (ticker de pilulas) e @eligi:online-card-paired
// (cartao roxo do canal online) sairam: viraram os 4 numeros da direita.
// @eligi:greet-nome @eligi:realtime-on @eligi:priorities-mounted

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus } from 'lucide-react'

import { useAuth } from '@/hooks/useAuth'
import AccessDenied from '@/app/components/AccessDenied'
import api from '@/shared/lib/apiClient'
import { DashboardOverview, DashboardPeriod, DashboardKPIs } from '@/features/dashboard/types'
import { useDashboardRealtime } from '@/features/dashboard/hooks/useDashboardRealtime'
import { useAgendaStore } from '@/features/agenda/hooks/useAgendaStore'
import { fmtBRL, fmtPercent, todayFull } from '@/features/dashboard/utils/format'

import RevenueHero          from './components/RevenueHero'
import TopProfessionalsCard from './components/TopProfessionalsCard'
import TodayScheduleCard    from './components/TodayScheduleCard'
import PrioritiesCard       from './components/PrioritiesCard'
import MissionCard from '@/features/onboarding/components/MissionCard' // @eligi:dash-mission-import
import { useOnboardingChecklist } from '@/features/dashboard/hooks/useOnboardingChecklist'
import PeriodSelector       from './components/PeriodSelector'
import OverdueBanner        from './components/OverdueBanner' // @eligi:odue-banner-import
import AmbientPhotosPrompt  from './components/AmbientPhotosPrompt' // @eligi:ambient-prompt-import
import { VG, VG_CSS } from './vgStyles'

// ─── helpers ───────────────────────────────────────────────────────────────

/** Saudacao por faixa horaria. O nome entra no render (withName). */
function greetingFor(hour: number): string {
  if (hour < 5)  return 'Boa madrugada!'
  if (hour < 12) return 'Bom dia!'
  if (hour < 18) return 'Boa tarde!'
  return 'Boa noite!'
}

/** "Boa tarde!" + "Gilson Calixta" -> "Boa tarde, Gilson!" */
function withName(greeting: string, fullName?: string | null): string {
  const first = (fullName ?? '').trim().split(' ')[0]
  return first ? greeting.replace(/!$/, `, ${first}!`) : greeting
}

function plural(n: number, singular: string, pluralWord: string): string {
  return n === 1 ? singular : pluralWord
}

/**
 * Resumo em linguagem natural. So afirma o que o payload garante —
 * nada de comparacao com historico que a API nao devolve.
 */
function buildSummary(kpis: DashboardKPIs, period: DashboardPeriod): string {
  const bookings = kpis.totalBookings
  const tomorrow = kpis.tomorrowBookings

  if (period === 'today') {
    const head = bookings === 0
      ? 'Nenhum atendimento registrado hoje'
      : `${bookings} ${plural(bookings, 'atendimento', 'atendimentos')} hoje`
    const tail = tomorrow > 0
      ? `, ${tomorrow} ${plural(tomorrow, 'agendado', 'agendados')} para amanhã`
      : ''
    return `${head}${tail}.`
  }

  const head = bookings === 0
    ? 'Nenhum atendimento no período'
    : `${bookings} ${plural(bookings, 'atendimento', 'atendimentos')} no período`
  // @eligi:dash-club-resumo
  return hasClubTicket(kpis)
    ? `${head}, ${fmtBRL(kpis.ticketAverage)} por atendimento.`
    : `${head}, ticket médio de ${fmtBRL(kpis.ticketAverage)}.`
}

// @eligi:dash-club-helper — negocio com clube (ou pacote) tem atendimento de R$ 0:
// o ticket vira "por atendimento" e o de quem paga no balcao aparece junto.
// Sem clube os dois valores sao iguais e a tela fica como antes.
function hasClubTicket(kpis: DashboardKPIs): boolean {
  return (kpis.revenueClub ?? 0) > 0
    || (kpis.ticketWalkIn != null && Math.abs(kpis.ticketWalkIn - kpis.ticketAverage) >= 0.5)
}


// ─── numeros do dia ─────────────────────────────────────────────────────────
// @eligi:vg-a-tiles — os 4 numeros da direita (presenca, faltas, pelo link,
// aniversarios) + notas fiscais quando o negocio emite. So afirmam o que o
// payload traz; sem comparacao inventada.

interface Tile {
  key:   string
  label: string
  value: string
  note:  string
  tone?: 'ok' | 'warn'
  href?: string
  wide?: boolean
}

function buildTiles(k: DashboardKPIs, period: DashboardPeriod, fiscal: DashboardOverview['fiscal']): Tile[] {
  const online = k.onlineBookings
  const growth = online.monthGrowth
  const tiles: Tile[] = [
    {
      key:   'presenca',
      label: 'Presença',
      value: k.totalBookings + k.noShowCount === 0 ? '—' : fmtPercent(k.attendanceRate),
      note:  k.totalBookings + k.noShowCount === 0 ? 'ninguém atendido ainda' : 'de quem tinha horário até agora',
      tone:  k.attendanceRate >= 90 ? 'ok' : undefined,
    },
    {
      key:   'faltas',
      label: 'Faltas',
      value: String(k.noShowCount),
      note:  k.noShowCount === 0 ? 'ninguém faltou' : `${fmtPercent(k.noShowRate)} dos horários`,
      tone:  k.noShowCount > 0 ? 'warn' : undefined,
    },
    {
      key:   'link',
      label: 'Pelo link',
      value: period === 'today' ? String(online.today) : String(online.month),
      note:  period === 'today'
        ? `${online.month} no mês${growth != null && growth !== 0 ? ` · ${growth > 0 ? '↑' : '↓'} ${Math.abs(growth)}%` : ''}`
        : `no mês${growth != null && growth !== 0 ? ` · ${growth > 0 ? '↑' : '↓'} ${Math.abs(growth)}%` : ''}`,
    },
    {
      key:   'aniversario',
      label: 'Aniversários',
      value: String(k.birthdaysWeek),
      note:  k.birthdaysWeek === 0
        ? 'ninguém nos próximos 7 dias'
        : k.birthdaysToday > 0 ? `${k.birthdaysToday} ${k.birthdaysToday === 1 ? 'é hoje' : 'são hoje'} · em 7 dias` : 'nos próximos 7 dias',
      href:  k.birthdaysWeek > 0 ? '/dashboard/clientes' : undefined,
    },
  ]
  if (fiscal) {
    tiles.push({
      key:   'nfse',
      label: 'Notas no mês',
      value: String(fiscal.monthAuthorized),
      note:  fiscal.monthValue > 0 ? fmtBRL(fiscal.monthValue) : 'nenhuma nota ainda',
      href:  fiscal.href,
      wide:  true,
    })
  }
  return tiles
}

function TileView({ t }: { t: Tile }) {
  const body = (
    <>
      <span className="vg-eye">{t.label}</span>
      <span className="vg-num" style={{ color: t.tone === 'warn' ? VG.AMBER : VG.INK }}>{t.value}</span>
      <small style={{ color: t.tone === 'ok' ? VG.GREEN_INK : VG.FAINT }}>{t.note}</small>
    </>
  )
  const cls = `vg-card vg-tile${t.wide ? ' vg-wide' : ''}`
  return t.href
    ? <Link href={t.href} className={cls}>{body}</Link>
    : <div className={cls}>{body}</div>
}

/** Proximo quarto de hora (09:10 -> 09:15). So roda no clique, nunca no render. */
function nextQuarter(): string {
  const d = new Date()
  const m = Math.ceil((d.getHours() * 60 + d.getMinutes() + 1) / 15) * 15
  const h = Math.min(23, Math.floor(m / 60))
  const mm = m >= 24 * 60 ? 45 : m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

// ─── pagina principal ──────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user: authUser } = useAuth()
  // @eligi:dash-checklist-once — um fetch do checklist para Prioridades e
  // Missao de lancamento; so o dono tem checklist.
  const checklist = useOnboardingChecklist(authUser?.role === 'BUSINESS_OWNER')
  const router = useRouter()
  const openCreate      = useAgendaStore(s => s.openCreate)
  const setSelectedDate = useAgendaStore(s => s.setSelectedDate)

  const [period, setPeriod]   = useState<DashboardPeriod>('today')
  const [data, setData]       = useState<DashboardOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  // Faixa horaria e hora congeladas na montagem: render estavel pro React Compiler.
  const [greeting] = useState(() => greetingFor(new Date().getHours()))
  const [nowHour]  = useState(() => new Date().getHours())

  const fetchData = useCallback(async (p: DashboardPeriod) => {
    try {
      const res = await api.get('/dashboard/overview', { params: { period: p } })
      setData(res.data)
      setError(null)
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } }
      setError(e.response?.data?.message ?? 'Não foi possível carregar a visão geral.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void fetchData(period) }, [fetchData, period])

  // Realtime: o servidor avisa que algo mudou, a pagina repergunta.
  const refreshCurrent = useCallback(() => { void fetchData(period) }, [fetchData, period])
  useDashboardRealtime(authUser?.businessId ?? undefined, refreshCurrent)

  // @eligi:vg-a-novo — abre o painel de novo agendamento ja na agenda, hoje,
  // no proximo quarto de hora. O painel vive na agenda; a loja e a mesma.
  const handleNew = useCallback(() => {
    setSelectedDate(new Date())
    openCreate(nextQuarter(), '')
    router.push('/dashboard/agenda')
  }, [openCreate, setSelectedDate, router])

  // BASIC_STAFF e RECEPTIONIST: nunca veem o dashboard — redirect silencioso
  const agendaOnlyRoles = ['BASIC_STAFF', 'RECEPTIONIST']
  if (authUser && agendaOnlyRoles.includes(authUser.role)) {
    router.replace('/dashboard/agenda')
    return null
  }
  const isStaff = Boolean(authUser && ['MANAGER', 'STAFF'].includes(authUser.role))

  if (isStaff) {
    return <AccessDenied message="A visão geral do dashboard é exclusiva para proprietários. Use o menu lateral para navegar." />
  }

  return (
    <div className="vg vg-in">
      <style>{VG_CSS}</style>

      {/* @eligi:odue-banner-use — mensalidade vencida dentro da tolerancia (so o dono) */}
      <OverdueBanner />
      {/* @eligi:ambient-prompt-use — pede as fotos do espaco (so o dono, sem foto) */}
      {authUser?.role === 'BUSINESS_OWNER' && authUser.id && <AmbientPhotosPrompt userId={authUser.id} />}

      <header className="vg-head">
        <div style={{ minWidth: 0 }}>
          <h1 className="vg-h1">{withName(greeting, authUser?.name)}</h1>
          <p className="vg-sub">{data ? buildSummary(data.kpis, period) : todayFull()}</p>
        </div>
        <div className="vg-actions">
          <PeriodSelector value={period} onChange={setPeriod} />
          <button type="button" className="vg-new" onClick={handleNew}>
            <Plus size={16} strokeWidth={2.4} aria-hidden /> Novo agendamento
          </button>
        </div>
      </header>

      {error && !data ? (
        <div className="vg-card" role="alert" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 200, fontSize: 14 }}>{error}</span>
          <button type="button" className="vg-new" onClick={() => { setLoading(true); void fetchData(period) }}>Tentar de novo</button>
        </div>
      ) : loading || !data ? (
        <div aria-busy="true" aria-label="Carregando a visão geral" className="vg-cols">
          <div className="vg-col vg-left">
            <div className="vg-skel vg-o1" style={{ height: 300 }} />
            <div className="vg-skel vg-o3" style={{ height: 260 }} />
          </div>
          <div className="vg-col vg-right">
            <div className="vg-skel vg-o2" style={{ height: 150 }} />
            <div className="vg-skel vg-o4" style={{ height: 200 }} />
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* @eligi:dash-mission-card — Missao de lancamento (some quando concluida) */}
          <MissionCard
            checklist={checklist}
            slug={authUser?.businessSlug ?? null}
            businessId={authUser?.businessId ?? null}
          />

          <div className="vg-cols">
            <div className="vg-col vg-left">
              <div className="vg-o1">
                <RevenueHero kpis={data.kpis} data={data.revenueChart} period={period} nowHour={nowHour} />
              </div>
              <div className="vg-o3">
                <TodayScheduleCard items={data.todaySchedule} tomorrowCount={data.kpis.tomorrowBookings} />
              </div>
            </div>
            <div className="vg-col vg-right">
              <div className="vg-o2">
                <PrioritiesCard alerts={data.alerts} fiscal={data.fiscal} checklist={checklist} /> {/* @eligi:dash-prio-checklist */}
              </div>
              <div className="vg-o4 vg-tiles">
                {buildTiles(data.kpis, period, data.fiscal).map(t => <TileView key={t.key} t={t} />)}
              </div>
              <div className="vg-o5">
                <TopProfessionalsCard professionals={data.topProfessionals} period={period} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
