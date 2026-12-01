'use client'
// src/features/agenda/components/BookingCard.tsx
// @eligi:card-c-desktop - card desktop/iPad. Desde dez/2026 o visual mora em
// shared/AgendaCardC (direcao C + selos S1), o mesmo do celular. Este arquivo
// so mantem a interface que AgendaGrid e AgendaIPadList ja usam.
import { memo } from 'react'
import { AgendaBooking } from '../types'
import AgendaCardC from './shared/AgendaCardC'

interface Props {
  booking:     AgendaBooking
  totalHeight: number
  narrow?:     boolean // dividindo a coluna com outro card ou bloqueio
}

function BookingCard({ booking, totalHeight, narrow = false }: Props) {
  return <AgendaCardC booking={booking} height={totalHeight} narrow={narrow} variant="desktop" />
}

export default memo(BookingCard)
