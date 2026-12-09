// src/features/agenda/types/index.ts
import type { ExtendedBands } from '@/features/extended-hours-pro/agenda'

export type AgendaProfessional = {
  id:        string
  name:      string
  avatarUrl?: string   // base64, color:gradient ou url
  workingHours?: { open: boolean; startTime: string; endTime: string } | null   // horário do prof no dia; null/ausente = segue o estabelecimento
  // @eligi:vac-fe-type — de ferias no dia pedido (back: /agenda/day). null/ausente = trabalha
  vacation?: { startDate: string; endDate: string; returnDate: string } | null
  // @eligi:pxh-fe-rail-type — janela do Modo Dezembro no dia (trilho de fogo). null/ausente = sem
  extended?: ExtendedBands | null
}

export type BookingStatus = 'CONFIRMED' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW'

export type AgendaBooking = {
  id:             string
  professionalId: string
  clientName:     string
  serviceName:    string
  serviceColor?:  string
  start:          string   // "HH:mm"
  end:            string   // "HH:mm"
  status:         BookingStatus
  isPaid?:        boolean  // tem venda CONFIRMED ligada (checkout completo)
  fromOnline?:             boolean  // veio do link público (selo 🚀)
  professionalPreference?: boolean  // cliente escolheu o profissional
  hasProducts?:            boolean  // escolheu produto na vitrine do link
  hasPlanIntent?:          boolean  // @eligi:plan-intent-fe-type — quer fechar plano (link)
  hasNote?:                boolean  // @eligi:booking-note-fe-type — tem nota interna da equipe
  // @eligi:birthday-agenda-fe-type
  birthdayInDays?:         number | null  // 0 = hoje; 1..6 = na semana; null = sem selo
  birthdayAge?:            number | null  // idade que completa; null quando nao ha ano
  hasClub?:                boolean  // cliente tem EligiClub ativo (selo globo) (selo ❤️)
  // @eligi:loyalty-fe-type
  clubPastDue?:            boolean  // clube com cobranca vencida (selo de alerta)
  membershipExpired?:      boolean  // assinatura do caixa vencida (selo renovar)
  seriesId?:               string | null  // @eligi:series-fe-type — ocorrencia de agendamento recorrente
  groupId?:                string | null  // @eligi:agenda-groupid-fe-type — mesmo atendimento (card emendado)
  extendedHours?:          'EARLY' | 'LATE' | null  // @eligi:pxh-fe-type — Modo Dezembro: antes ou depois do horario
}

export type AgendaBlock = {
  id:             string
  professionalId: string
  date:           string   // "YYYY-MM-DD"
  startTime:      string   // "HH:mm"
  endTime:        string   // "HH:mm"
  reason:         string | null
  // @eligi:lunch-agenda-kind
  // OPCIONAL: ausente = BLOCK. O back manda desde a fatia 4a, mas manter
  // opcional evita quebrar qualquer AgendaBlock montado a mao no repo.
  // 'LUNCH' tem id sintetico (lunch:<prof>:<data>) e NAO e linha de tabela —
  // nunca mande esse id para PUT/DELETE /blocks.
  kind?:          'BLOCK' | 'LUNCH'
}