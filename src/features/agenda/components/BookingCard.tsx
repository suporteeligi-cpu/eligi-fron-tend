'use client'
// src/features/agenda/components/BookingCard.tsx
// @eligi:card-c-desktop - card desktop/iPad. Desde dez/2026 o visual mora em
// shared/AgendaCardC (direcao C + selos S1), o mesmo do celular. Este arquivo
// so mantem a interface que AgendaGrid e AgendaIPadList ja usam.
import { memo } from 'react'
import { AgendaBooking } from '../types'
import AgendaCardC from './shared/AgendaCardC'
import type { GroupJoin } from '../utils/groupJoin'

interface Props {
  booking:     AgendaBooking
  totalHeight: number
  narrow?:     boolean // dividindo a coluna com outro card ou bloqueio
  join?:       GroupJoin // @eligi:card-a-join-prop - emenda com o servico vizinho do mesmo atendimento
}

function BookingCard({ booking, totalHeight, narrow = false, join }: Props) {
  return <AgendaCardC booking={booking} height={totalHeight} narrow={narrow} join={join} variant="desktop" />
}

export default memo(BookingCard)
