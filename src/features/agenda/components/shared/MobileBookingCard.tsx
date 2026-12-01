'use client'
// src/features/agenda/components/shared/MobileBookingCard.tsx
// @eligi:card-c-mobile - card do celular. Desde dez/2026 o visual mora em
// AgendaCardC (direcao C + selos S1), o mesmo do desktop. Este arquivo so
// mantem a interface que AgendaMobileList ja usa (inclusive o arrasto).
import { memo } from 'react'
import { AgendaBooking } from '../../types'
import AgendaCardC from './AgendaCardC'

interface Props {
  booking:     AgendaBooking
  height:      number
  isDragging?: boolean
  narrow?:     boolean // dividindo a coluna com outro card ou bloqueio
}

function MobileBookingCard({ booking, height, isDragging = false, narrow = false }: Props) {
  return <AgendaCardC booking={booking} height={height} narrow={narrow} variant="mobile" isDragging={isDragging} />
}

export default memo(MobileBookingCard)
