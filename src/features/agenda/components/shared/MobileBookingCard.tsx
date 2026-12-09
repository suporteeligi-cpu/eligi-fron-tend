'use client'
// src/features/agenda/components/shared/MobileBookingCard.tsx
// @eligi:card-c-mobile - card do celular. Desde dez/2026 o visual mora em
// AgendaCardC (direcao C + selos S1), o mesmo do desktop. Este arquivo so
// mantem a interface que AgendaMobileList ja usa (inclusive o arrasto).
import { memo } from 'react'
import { AgendaBooking } from '../../types'
import AgendaCardC from './AgendaCardC'
import type { GroupJoin } from '../../utils/groupJoin'

interface Props {
  booking:     AgendaBooking
  height:      number
  isDragging?: boolean
  narrow?:     boolean // dividindo a coluna com outro card ou bloqueio
  join?:       GroupJoin // @eligi:card-a-join-prop - emenda com o servico vizinho do mesmo atendimento
}

function MobileBookingCard({ booking, height, isDragging = false, narrow = false, join }: Props) {
  return <AgendaCardC booking={booking} height={height} narrow={narrow} join={join} variant="mobile" isDragging={isDragging} />
}

export default memo(MobileBookingCard)
