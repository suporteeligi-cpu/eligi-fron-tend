'use client'
// src/features/agenda/components/shared/AgendaCardC.tsx
// @eligi:card-c - card da agenda na direcao C (aprovada em 30/11/2026), unico
// para os 3 layouts. Fundo tingido da cor do servico, borda na mesma cor.
// @eligi:card-c-v3 - selos na variacao V3 "moedinha no canto" (01/12/2026):
//   CHEIO  >= 64px : etiqueta = moedinha colorida com icone + texto escuro, ate 3 + "+N"
//   MEDIO  40-63px : moedinhas sobrepostas no canto
//   CURTO  22-39px : moedinhas sobrepostas, menores
//   MICRO  <  22px : moedinhas sobrepostas, pequenas
// @eligi:card-c-v31 - regra do empilhado (01/12/2026): ate 3 selos aparecem
// TODOS, levemente sobrepostos, como os selos antigos; "+N" so acima de 3.
// Card dividindo a coluna (narrow) desce um nivel nos selos e tira o horario
// antes do nome. Prioridade: alerta > pago > clube > online > resto.
// Nada se perde: aria-label e title listam todos os selos; o clique abre o detalhe.
// @eligi:card-a - direcao A (escolhida pelo Eli em 08/12/2026, agenda do Gilson):
//   - selos sao a MESMA moedinha no canto em todos os tamanhos (o card cheio nao
//     escreve mais "Pago"; o nome do selo fica no title/aria);
//   - card curto mostra hora, primeiro nome e servico, com reticencias no servico;
//   - servico que continua o anterior do mesmo atendimento fica emendado nele e
//     mostra "↳ servico" no lugar do nome (ver utils/groupJoin.ts).
import {
  AlertTriangle, Cake, RefreshCw, DollarSign, Globe, Rocket, Heart,
  ShoppingBag, Star, Repeat, StickyNote, Flame,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { inkForPastel, cardSurface, stripOf } from '../../utils/contrast'
import type { GroupJoin } from '../../utils/groupJoin'
import { useCardStyle } from '@/hooks/useCardStyle' // @eligi:card-variant-import
import { typography } from '@/shared/theme'
import { brand } from '@/shared/brand.generated'
import { AgendaBooking } from '../../types'

export type CardVariant = 'desktop' | 'mobile'

type SealTone = 'alert' | 'paid' | 'club' | 'online' | 'pref' | 'bday' | 'bdayWeek' | 'flame' | 'neutral'
interface Seal { key: string; label: string; tone: SealTone; icon: LucideIcon }

const H_FULL  = 64
const H_MID   = 40
const H_SHORT = 22

// Online em azul a pedido do Eli (01/12/2026). O token de canal (brand.channel.online)
// e roxo e segue nos Relatorios; se unificar, troque so esta linha.
const ONLINE_BLUE = brand.functional.info
// @eligi:card-c-bday - aniversario em rosa de festa (pedido do Eli, 01/12/2026; o ambar
// era de alerta e nao combinava com bolo). Cor com funcao unica: aniversario do cliente.
const BDAY_PINK = '#db2777'

const COIN_BG: Record<SealTone, string> = {
  alert:   brand.functional.warning,
  paid:    brand.successScale.base,
  club:    brand.core.graphite,
  online:  ONLINE_BLUE,
  pref:    brand.core.redAction,
  bday:    BDAY_PINK,
  bdayWeek: brand.core.white,
  flame:   brand.extendedHours.flame, // @eligi:pxh-card-coin — Modo Dezembro
  neutral: '#8a8a93',
}
const COIN_INK: Record<SealTone, string> = {
  alert: brand.core.graphite, paid: brand.core.white, club: brand.core.white,
  online: brand.core.white, pref: brand.core.white, bday: brand.core.white,
  bdayWeek: BDAY_PINK, flame: brand.core.white, neutral: brand.core.white,
}
// Ate este numero de selos, todos aparecem; acima, os primeiros + "+N".
const MAX_STACK = 3

/** Selos do agendamento em ordem de prioridade. */
export function buildSeals(b: AgendaBooking): Seal[] {
  const out: Seal[] = []
  if (b.clubPastDue)            out.push({ key: 'club-due', label: 'Clube vencido',    tone: 'alert',   icon: AlertTriangle })
  if (b.birthdayInDays === 0)   out.push({ key: 'bday',     label: 'Aniversário hoje', tone: 'bday',    icon: Cake })
  if (b.membershipExpired)      out.push({ key: 'renew',    label: 'Renovar plano',    tone: 'alert',   icon: RefreshCw })
  // @eligi:pxh-card-seal — Modo Dezembro: logo depois dos alertas, para caber no card curto
  if (b.extendedHours)          out.push({ key: 'xh', label: b.extendedHours === 'EARLY' ? 'Antes do horário' : 'Depois do horário', tone: 'flame', icon: Flame })
  if (b.isPaid)                 out.push({ key: 'paid',     label: 'Pago',             tone: 'paid',    icon: DollarSign })
  if (b.hasClub)                out.push({ key: 'club',     label: 'Clube',            tone: 'club',    icon: Globe })
  if (b.fromOnline)             out.push({ key: 'online',   label: 'Online',           tone: 'online',  icon: Rocket })
  if (b.professionalPreference) out.push({ key: 'pref',     label: 'Preferência',      tone: 'pref',    icon: Heart })
  if (b.hasProducts)            out.push({ key: 'prod',     label: 'Leva produto',     tone: 'neutral', icon: ShoppingBag })
  if (b.hasPlanIntent)          out.push({ key: 'plan',     label: 'Quer plano',       tone: 'neutral', icon: Star })
  if (b.seriesId)               out.push({ key: 'series',   label: 'Recorrente',       tone: 'neutral', icon: Repeat })
  if (b.hasNote)                out.push({ key: 'note',     label: 'Nota da equipe',   tone: 'neutral', icon: StickyNote })
  if (b.birthdayInDays !== null && b.birthdayInDays !== undefined && b.birthdayInDays > 0)
                                out.push({ key: 'bday-week', label: 'Aniversário na semana', tone: 'bdayWeek', icon: Cake })
  return out
}

// @eligi:card-variant-noborderof - fundo/borda agora vem de cardSurface (contrast.ts)

/** Moedinha colorida com o icone do selo. `ring` = borda branca (quando fica sobre o card). */
function Coin({ seal, size, ring = false, index = 0, overlap = false }: {
  seal: Seal; size: number; ring?: boolean; index?: number; overlap?: boolean
}) {
  const Icon = seal.icon
  const iconSize = Math.max(6, Math.round(size * 0.6))
  return (
    <span aria-hidden style={{
      width: size, height: size, borderRadius: '50%', background: COIN_BG[seal.tone],
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      boxSizing: 'border-box', position: 'relative', zIndex: 10 - index,
      marginLeft: overlap && index > 0 ? -Math.round(size * 0.28) : 0,
      border: seal.tone === 'bdayWeek'
        ? `${size >= 14 ? 1.5 : 1}px solid ${BDAY_PINK}`
        : ring ? `${size >= 14 ? 1.5 : 1}px solid ${brand.core.white}` : undefined,
      boxShadow: ring ? '0 1px 3px rgba(0,0,0,0.25)' : undefined,
    }}>
      <Icon size={iconSize} color={COIN_INK[seal.tone]} strokeWidth={2.8}
        fill={seal.tone === 'pref' ? COIN_INK[seal.tone] : 'none'} />
    </span>
  )
}

function More({ n, color }: { n: number; color: string }) {
  if (n <= 0) return null
  return <span style={{ fontSize: 10, fontWeight: 700, color, flexShrink: 0, marginLeft: 3 }}>+{n}</span>
}

export default function AgendaCardC({ booking, height, narrow = false, variant, isDragging = false, join }: {
  booking:     AgendaBooking
  height:      number
  narrow?:     boolean
  variant:     CardVariant
  isDragging?: boolean
  join?:       GroupJoin
}) {
  const ink      = inkForPastel()
  const surface  = cardSurface(useCardStyle(), booking.serviceColor) // @eligi:card-variant-surface
  const isNoShow = booking.status === 'NO_SHOW'
  const seals    = buildSeals(booking)
  const stack    = seals.length > MAX_STACK ? seals.slice(0, MAX_STACK) : seals
  const hidden   = seals.length - stack.length
  const cont     = !!join?.cont
  // Emendar (cantos retos, sem vao) so com a coluna inteira; dividindo a coluna o
  // vizinho pode estar em outra faixa.
  const glueTop  = cont && !narrow && !isDragging
  const glueNext = !!join?.joinNext && !narrow && !isDragging

  // Nivel pela altura; card dividindo a coluna desce um nivel so nos selos.
  const tier: 'full' | 'mid' | 'short' | 'micro' =
    height >= H_FULL ? 'full' : height >= H_MID ? 'mid' : height >= H_SHORT ? 'short' : 'micro'
  const sealTier = narrow
    ? (tier === 'full' ? 'mid' : tier === 'mid' ? 'short' : tier)
    : tier

  const radius  = variant === 'mobile' ? 10 : 8
  const r       = tier === 'micro' ? Math.min(radius, 6) : radius
  const range   = `${booking.start}–${booking.end}`
  const first   = booking.clientName.trim().split(/\s+/)[0] || booking.clientName
  const allText = seals.map(s => s.label).join(', ')
  const aria    = `Agendamento ${booking.clientName}, ${booking.start} às ${booking.end}${booking.serviceName ? `, ${booking.serviceName}` : ''}${cont ? ', continuação do atendimento' : ''}${isNoShow ? ', não compareceu' : ''}${allText ? `. ${allText}` : ''}`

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
  // "↳ servico" da continuacao, na cor do servico
  const arrow = <span aria-hidden style={{ color: stripOf(booking.serviceColor), fontWeight: 700 }}>↳ </span>

  const noShowTag = isNoShow && tier !== 'micro' ? (
    <span style={{ height: 16, padding: '0 6px', borderRadius: 5, background: brand.functional.error, color: brand.core.white, fontSize: 9, fontWeight: 700, letterSpacing: '0.03em', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
      NÃO VEIO
    </span>
  ) : null

  // Canto: moedinhas sobrepostas em todos os tamanhos (@eligi:card-a-coins).
  let cornerNode: React.ReactNode = null
  let cornerPad = 0
  if (stack.length > 0) {
    const size = sealTier === 'full' || sealTier === 'mid' ? 16 : sealTier === 'short' ? 14 : Math.min(12, Math.max(9, height - 6))
    const step = size - Math.round(size * 0.28)
    const topAligned = sealTier === 'full' || sealTier === 'mid'
    cornerNode = (
      <span aria-hidden style={{
        position: 'absolute', right: sealTier === 'micro' ? 3 : 6, zIndex: 3, display: 'inline-flex', alignItems: 'center',
        ...(topAligned ? { top: 6 } : { top: '50%', transform: 'translateY(-50%)' }),
      }}>
        {stack.map((s, i) => <Coin key={s.key} seal={s} size={size} ring={size >= 12} overlap index={i} />)}
        <More n={hidden} color={ink.secondary} />
      </span>
    )
    cornerPad = size + (stack.length - 1) * step + (hidden > 0 ? 16 : 0) + 2
  }

  const padTop  = tier === 'full' ? 7 : tier === 'mid' ? 5 : 0
  const padBot  = tier === 'full' ? 6 : tier === 'mid' ? 4 : 0
  const padLeft = (tier === 'full' || tier === 'mid' ? 10 : 9) + surface.padLeft // @eligi:card-variant-pad
  const padRight = (tier === 'micro' ? 6 : 8) + cornerPad

  // Emenda: o de cima perde os cantos de baixo e cresce 2px (cobre o vao); o de
  // baixo perde os cantos de cima e ganha a linha tracejada na cor do servico.
  const corners = `${glueTop ? 0 : r}px ${glueTop ? 0 : r}px ${glueNext ? 0 : r}px ${glueNext ? 0 : r}px`
  const dashed  = `1px dashed ${stripOf(booking.serviceColor)}99`

  return (
    <div
      role="button"
      aria-label={aria}
      title={allText || undefined}
      className="eligi-card-c"
      style={{
        position: 'relative', width: '100%', height: glueNext ? 'calc(100% + 2px)' : '100%', boxSizing: 'border-box', overflow: 'hidden',
        borderRadius: corners,
        background: surface.background, // @eligi:card-variant-bg
        border: surface.border,
        ...(glueTop ? { borderTop: dashed } : null),
        ...(glueNext ? { borderBottomWidth: 0 } : null),
        color: ink.primary, fontFamily: typography.fontFamily,
        opacity: isNoShow ? 0.6 : 1,
        display: 'flex', flexDirection: 'column',
        justifyContent: tier === 'full' || tier === 'mid' ? 'flex-start' : 'center',
        padding: `${padTop}px ${padRight}px ${padBot}px ${padLeft}px`,
        gap: tier === 'full' ? 2 : 1,
        cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none',
        // @eligi:pxh-card-border — direcao C: card alto ganha a borda de fogo
        boxShadow: [surface.inset, booking.extendedHours && tier === 'full' ? `inset 0 0 0 2px ${brand.extendedHours.flame}` : null, isDragging ? '0 14px 36px rgba(17,17,20,0.18), 0 4px 12px rgba(17,17,20,0.12)' : (glueTop || glueNext) ? null : '0 1px 2px rgba(17,17,20,0.05)'].filter(Boolean).join(', ') || 'none', // @eligi:card-variant-shadow
        transform: isDragging ? 'scale(1.04)' : undefined,
        transition: isDragging ? 'none' : 'box-shadow 0.15s ease, transform 0.12s ease',
      }}
    >
      <style>{`
        @media (hover:hover){ .eligi-card-c:hover{ box-shadow:0 4px 12px rgba(17,17,20,0.10) } }
        .eligi-card-c:active{ transform:scale(0.99) }
      `}</style>

      {cornerNode}

      {tier === 'full' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span style={timeStyle}>{narrow ? booking.start : range}</span>
            {noShowTag}
          </div>
          {cont ? (
            <div style={{ ...nameStyle, fontSize: narrow ? 13 : 14, lineHeight: 1.25 }}>{arrow}{booking.serviceName}</div>
          ) : (
            <>
              <div style={{ ...nameStyle, fontFamily: typography.fontFamilyDisplay, fontSize: narrow ? 14 : 16, lineHeight: 1.2 }}>{booking.clientName}</div>
              {booking.serviceName && <div style={{ ...svcStyle, fontSize: 12 }}>{booking.serviceName}</div>}
            </>
          )}
        </>
      )}

      {tier === 'mid' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span style={timeStyle}>{narrow ? booking.start : range}</span>
            {noShowTag}
          </div>
          {cont ? (
            <div style={{ ...nameStyle, fontSize: 13, lineHeight: 1.2 }}>{arrow}{booking.serviceName}</div>
          ) : (
            <div style={{ ...nameStyle, fontSize: 14, lineHeight: 1.2 }}>
              {booking.clientName}
              {booking.serviceName && <span style={{ fontWeight: 600, fontSize: 11.5, color: ink.secondary }}> · {booking.serviceName}</span>}
            </div>
          )}
        </>
      )}

      {(tier === 'short' || tier === 'micro') && (
        <div style={{ display: 'flex', alignItems: 'center', gap: tier === 'micro' ? 4 : 6, minWidth: 0, width: '100%' }}>
          <span style={timeStyle}>{booking.start}</span>
          <span style={{ ...nameStyle, fontSize: tier === 'micro' ? 10 : narrow ? 12 : 12.5, flex: '1 1 auto' }}>
            {cont ? <>{arrow}{booking.serviceName}</> : (
              <>
                {first}
                {booking.serviceName && <span style={{ fontWeight: 600, color: ink.secondary }}> · {booking.serviceName}</span>}
              </>
            )}
          </span>
          {noShowTag}
        </div>
      )}
    </div>
  )
}
