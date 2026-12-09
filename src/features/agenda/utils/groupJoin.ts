// src/features/agenda/utils/groupJoin.ts
// @eligi:card-a-join - direcao A do card (escolhida pelo Eli em 08/12/2026):
// servicos do mesmo atendimento (mesmo groupId), com o mesmo profissional e
// colados no horario (o fim de um e o inicio do outro), aparecem emendados.
// O segundo mostra "↳ servico" no lugar do nome do cliente.
import type { AgendaBooking } from '../types'

export interface GroupJoin {
  /** Continua o servico anterior do mesmo atendimento (comeca quando ele acaba). */
  cont:     boolean
  /** O proximo servico do mesmo atendimento comeca quando este acaba. */
  joinNext: boolean
}

const NONE: GroupJoin = { cont: false, joinNext: false }

/** Funcao pura: para cada agendamento, se ele emenda com o anterior e/ou o proximo. */
export function groupJoins(bookings: readonly AgendaBooking[]): Map<string, GroupJoin> {
  const ends   = new Set<string>()
  const starts = new Set<string>()
  const live = bookings.filter(b => b.groupId && b.status !== 'CANCELED')
  for (const b of live) {
    ends.add(`${b.groupId}|${b.professionalId}|${b.end}`)
    starts.add(`${b.groupId}|${b.professionalId}|${b.start}`)
  }
  const out = new Map<string, GroupJoin>()
  for (const b of live) {
    const cont     = ends.has(`${b.groupId}|${b.professionalId}|${b.start}`)
    const joinNext = starts.has(`${b.groupId}|${b.professionalId}|${b.end}`)
    if (cont || joinNext) out.set(b.id, { cont, joinNext })
  }
  return out
}

export function joinOf(map: Map<string, GroupJoin>, id: string): GroupJoin {
  return map.get(id) ?? NONE
}
