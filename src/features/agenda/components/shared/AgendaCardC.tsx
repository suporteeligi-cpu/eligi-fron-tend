'use client'
// src/features/agenda/components/shared/AgendaCardC.tsx
// @eligi:card-c - card da agenda na direcao C (aprovada em 30/11/2026), unico
// para os 3 layouts. Fundo tingido da cor do servico, borda na mesma cor e
// selos como etiquetas de texto que se adaptam ao tamanho (direcao S1):
//   CHEIO  >= 64px : etiquetas de texto, ate 3 + "+N"
//   MEDIO  40-63px : pontos coloridos no canto, ate 3 + "+N"
//   CURTO  22-39px : uma linha, 1 ponto (o de maior prioridade)
//   MICRO  <  22px : o selo vira a borda direita colorida (3px)
// Card dividindo a coluna (narrow) desce um nivel nos selos e tira o horario
// antes do nome. Prioridade: alerta > pago > clube > resto (resto so no "+N").
// Nada se perde: aria-label e title listam todos os selos; o clique abre o detalhe.
// Cores so de tokens (brand.generated); o texto do card e sempre escuro sobre o pastel.
import { pastelOf, stripOf, inkForPastel } from '../../utils/contrast'
import { typography } from '@/shared/theme'
import { brand } from '@/shared/brand.generated'
import { AgendaBooking } from '../../types'

export type CardVariant = 'desktop' | 'mobile'

type SealTone = 'alert' | 'paid' | 'club' | 'neutral'
interface Seal { key: string; label: string; tone: SealTone }

const H_FULL  = 64
const H_MID   = 40
const H_SHORT = 22

const TONE_DOT: Record<Exclude<SealTone, 'neutral'>, string> = {
  alert: brand.functional.warning,
  paid:  brand.successScale.base,
  club:  brand.core.graphite,
}

/** Selos do agendamento em ordem de prioridade. */
export function buildSeals(b: AgendaBooking): Seal[] {
  const out: Seal[] = []
  if (b.clubPastDue)              out.push({ key: 'club-due', label: 'Clube vencido',       tone: 'alert' })
  if (b.birthdayInDays === 0)     out.push({ key: 'bday',     label: 'Aniversário hoje',    tone: 'alert' })
  if (b.membershipExpired)        out.push({ key: 'renew',    label: 'Renovar plano',       tone: 'alert' })
  if (b.isPaid)                   out.push({ key: 'paid',     label: 'Pago',                tone: 'paid' })
  if (b.hasClub)                  out.push({ key: 'club',     label: 'Clube',               tone: 'club' })
  if (b.fromOnline)               out.push({ key: 'online',   label: 'Online',              tone: 'neutral' })
  if (b.professionalPreference)   out.push({ key: 'pref',     label: 'Preferência',         tone: 'neutral' })
  if (b.hasProducts)              out.push({ key: 'prod',     label: 'Leva produto',        tone: 'neutral' })
  if (b.hasPlanIntent)            out.push({ key: 'plan',     label: 'Quer plano',          tone: 'neutral' })
  if (b.seriesId)                 out.push({ key: 'series',   label: 'Recorrente',          tone: 'neutral' })
  if (b.hasNote)                  out.push({ key: 'note',     label: 'Nota da equipe',      tone: 'neutral' })
  if (b.birthdayInDays !== null && b.birthdayInDays !== undefined && b.birthdayInDays > 0)
                                  out.push({ key: 'bday-week', label: 'Aniversário na semana', tone: 'neutral' })
  return out
}

function borderOf(serviceColor?: string): string {
  const strip = stripOf(serviceColor)
  return /^#[0-9a-fA-F]{6}$/.test(strip) ? `${strip}59` : 'rgba(17,17,20,0.10)'
}

function Tag({ seal }: { seal: Seal }) {
  const base: React.CSSProperties = {
    height: 17, padding: '0 6px', borderRadius: 5, display: 'inline-flex', alignItems: 'center',
    fontSize: 10, fontWeight: 700, letterSpacing: '0.02em', textTransform: 'uppercase',
    whiteSpace: 'nowrap', flexShrink: 0, boxSizing: 'border-box',
  }
  if (seal.tone === 'paid') return <span style={{ ...base, background: brand.successScale.base, color: brand.core.white }}>{seal.label}</span>
  if (seal.tone === 'club') return <span style={{ ...base, background: brand.core.graphite, color: brand.core.white }}>{seal.label}</span>
  if (seal.tone === 'alert') return <span style={{ ...base, background: 'rgba(245,158,11,0.14)', border: `1px solid ${brand.functional.warning}`, color: brand.functionalLegacy.amberInk }}>{seal.label}</span>
  return <span style={{ ...base, border: '1px solid rgba(17,17,20,0.20)', color: brand.surfaceLight.ink2 }}>{seal.label}</span>
}

function Dot({ tone, size = 8 }: { tone: Exclude<SealTone, 'neutral'>; size?: number }) {
  return <span aria-hidden style={{ width: size, height: size, borderRadius: '50%', background: TONE_DOT[tone], flexShrink: 0, display: 'inline-block' }} />
}

function More({ n, color }: { n: number; color: string }) {
  if (n <= 0) return null
  return <span style={{ fontSize: 10, fontWeight: 700, color, flexShrink: 0 }}>+{n}</span>
}

export default function AgendaCardC({ booking, height, narrow = false, variant, isDragging = false }: {
  booking:     AgendaBooking
  height:      number
  narrow?:     boolean
  variant:     CardVariant
  isDragging?: boolean
}) {
  const ink      = inkForPastel()
  const isNoShow = booking.status === 'NO_SHOW'
  const seals    = buildSeals(booking)
  const strong   = seals.filter((s): s is Seal & { tone: Exclude<SealTone, 'neutral'> } => s.tone !== 'neutral')

  // Nivel pela altura; card dividindo a coluna desce um nivel so nos selos.
  const tier: 'full' | 'mid' | 'short' | 'micro' =
    height >= H_FULL ? 'full' : height >= H_MID ? 'mid' : height >= H_SHORT ? 'short' : 'micro'
  const sealTier = narrow
    ? (tier === 'full' ? 'mid' : tier === 'mid' ? 'short' : tier)
    : tier

  const radius  = variant === 'mobile' ? 10 : 8
  const range   = `${booking.start}–${booking.end}`
  const allText = seals.map(s => s.label).join(', ')
  const aria    = `Agendamento ${booking.clientName}, ${booking.start} às ${booking.end}${booking.serviceName ? `, ${booking.serviceName}` : ''}${isNoShow ? ', não compareceu' : ''}${allText ? `. ${allText}` : ''}`
  const microEdge = sealTier === 'micro' && strong[0] ? TONE_DOT[strong[0].tone] : null

  const timeStyle: React.CSSProperties = {
    fontFamily: typography.fontFamilyMono, fontSize: tier === 'micro' ? 9 : 10.5, fontWeight: 500,
    color: ink.secondary, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0, lineHeight: 1.1,
  }
  const nameStyle: React.CSSProperties = {
    fontWeight: 700, color: ink.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    minWidth: 0, letterSpacing: '-0.2px', textDecoration: isNoShow && tier === 'micro' ? 'line-through' : undefined,
  }
  const svcStyle: React.CSSProperties = {
    fontSize: 11, fontWeight: 600, color: ink.secondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
  }

  const noShowTag = isNoShow && tier !== 'micro' ? (
    <span style={{ height: 16, padding: '0 6px', borderRadius: 5, background: brand.functional.error, color: brand.core.white, fontSize: 9, fontWeight: 700, letterSpacing: '0.03em', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
      NÃO VEIO
    </span>
  ) : null

  const dotsCorner = (sealTier === 'mid' || sealTier === 'short') && strong.length > 0 ? (
    <span aria-hidden style={{ position: 'absolute', top: sealTier === 'mid' ? 7 : '50%', right: 8, transform: sealTier === 'mid' ? undefined : 'translateY(-50%)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {(sealTier === 'mid' ? strong.slice(0, 3) : strong.slice(0, 1)).map(s => <Dot key={s.key} tone={s.tone} />)}
      {sealTier === 'mid' && <More n={seals.length - Math.min(strong.length, 3)} color={ink.secondary} />}
    </span>
  ) : null
  const cornerPad = dotsCorner ? (sealTier === 'mid' ? 46 : 18) : 0

  return (
    <div
      role="button"
      aria-label={aria}
      title={allText || undefined}
      className="eligi-card-c"
      style={{
        position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', overflow: 'hidden',
        borderRadius: tier === 'micro' ? Math.min(radius, 6) : radius,
        background: pastelOf(booking.serviceColor),
        border: `1px solid ${borderOf(booking.serviceColor)}`,
        color: ink.primary, fontFamily: typography.fontFamily,
        opacity: isNoShow ? 0.6 : 1,
        display: 'flex', flexDirection: 'column',
        justifyContent: tier === 'full' || tier === 'mid' ? 'flex-start' : 'center',
        padding: tier === 'full' ? '7px 10px 6px' : tier === 'mid' ? `5px ${8 + cornerPad}px 4px 10px` : `0 ${8 + cornerPad}px 0 9px`,
        gap: tier === 'full' ? 2 : 1,
        cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none',
        boxShadow: isDragging ? '0 14px 36px rgba(17,17,20,0.18), 0 4px 12px rgba(17,17,20,0.12)' : '0 1px 2px rgba(17,17,20,0.05)',
        transform: isDragging ? 'scale(1.04)' : undefined,
        transition: isDragging ? 'none' : 'box-shadow 0.15s ease, transform 0.12s ease',
      }}
    >
      <style>{`
        @media (hover:hover){ .eligi-card-c:hover{ box-shadow:0 4px 12px rgba(17,17,20,0.10) } }
        .eligi-card-c:active{ transform:scale(0.99) }
      `}</style>

      {microEdge && (
        <span aria-hidden style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 3, background: microEdge }} />
      )}
      {dotsCorner}

      {tier === 'full' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 0 }}>
            <span style={timeStyle}>{narrow ? booking.start : range}</span>
            {noShowTag ?? (!narrow && booking.serviceName ? <span style={{ ...svcStyle, textAlign: 'right' }}>{booking.serviceName}</span> : null)}
          </div>
          <div style={{ ...nameStyle, fontFamily: typography.fontFamilyDisplay, fontSize: narrow ? 14 : 16, lineHeight: 1.2 }}>{booking.clientName}</div>
          {narrow && booking.serviceName && <div style={svcStyle}>{booking.serviceName}</div>}
          {sealTier === 'full' && seals.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 'auto', paddingTop: 3, minWidth: 0, overflow: 'hidden' }}>
              {seals.slice(0, 3).map(s => <Tag key={s.key} seal={s} />)}
              <More n={seals.length - 3} color={ink.secondary} />
            </div>
          )}
        </>
      )}

      {tier === 'mid' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span style={timeStyle}>{narrow ? booking.start : range}</span>
            {noShowTag ?? (!narrow && booking.serviceName ? <span style={{ ...svcStyle, fontSize: 10.5 }}>· {booking.serviceName}</span> : null)}
          </div>
          <div style={{ ...nameStyle, fontSize: 14, lineHeight: 1.2 }}>{booking.clientName}</div>
        </>
      )}

      {(tier === 'short' || tier === 'micro') && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, width: '100%' }}>
          {!narrow && <span style={timeStyle}>{booking.start}</span>}
          <span style={{ ...nameStyle, fontSize: tier === 'micro' ? 10 : narrow ? 12 : 13, flex: '1 1 auto' }}>
            {booking.clientName}
            {!narrow && tier === 'short' && booking.serviceName && (
              <span style={{ fontWeight: 600, color: ink.secondary }}> · {booking.serviceName}</span>
            )}
          </span>
          {noShowTag}
        </div>
      )}
    </div>
  )
}
