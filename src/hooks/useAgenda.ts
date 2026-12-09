'use client'
// src/hooks/useAgenda.ts

import { useEffect, useState, useCallback, useRef } from 'react'
import api from '@/lib/api'
import { AgendaBooking, AgendaProfessional } from '@/features/agenda/types'

// ─── Tipos do payload bruto da API ───────────────────────────────────────────
interface ApiBooking {
  id:             string
  professionalId: string
  clientName:     string
  serviceName?:   string
  serviceColor?:  string | null   // ← vem do backend
  service?: {
    name?:  string
    color?: string | null         // ← também pode vir aninhado
  }
  start:     string   // "HH:mm"
  end:       string   // "HH:mm"
  status?:   string
  isPaid?:   boolean
  hasProducts?:            boolean   // escolheu produto na vitrine do link
  hasPlanIntent?:          boolean   // @eligi:plan-intent-api-type — quer fechar plano (link)
  hasNote?:                boolean   // @eligi:booking-note-api-type — tem nota interna (so o selo)
  birthdayInDays?:         number | null  // @eligi:birthday-api-type
  birthdayAge?:            number | null
  fromOnline?:             boolean   // ← veio do link público (🚀)
  professionalPreference?: boolean   // ← cliente escolheu o profissional (❤️)
  hasClub?:                boolean   // ← cliente tem EligiClub ativo (globo)
  clubPastDue?:            boolean   // @eligi:loyalty-api-type — clube PAST_DUE
  membershipExpired?:      boolean   // assinatura do caixa vencida
  seriesId?:               string | null  // @eligi:series-api-type
  groupId?:                string | null  // @eligi:agenda-groupid-api-type
  extendedHours?:          'EARLY' | 'LATE' | null  // @eligi:pxh-api-type — caiu no horario estendido
  // legado
  time?:     string
  duration?: number
}

interface AgendaPayload {
  businessId:    string
  date:          string
  professionals: AgendaProfessional[]
  bookings:      ApiBooking[]
}

interface ApiResponse {
  success?: boolean
  data?:    AgendaPayload
}

// ─── Adaptador ───────────────────────────────────────────────────────────────
function adaptBooking(b: ApiBooking): AgendaBooking {
  const validStatuses = ['CONFIRMED', 'COMPLETED', 'CANCELED', 'NO_SHOW'] as const
  type BS = typeof validStatuses[number]

  const status: BS = validStatuses.includes(b.status as BS)
    ? (b.status as BS)
    : 'CONFIRMED'

  const start = b.start || b.time || '08:00'
  const end   = b.end   || '08:30'

  // Cor: pode vir diretamente como serviceColor ou dentro de service.color
  const serviceColor = b.serviceColor ?? b.service?.color ?? null

  return {
    id:             b.id,
    professionalId: b.professionalId,
    clientName:     b.clientName,
    serviceName:    b.serviceName || b.service?.name || 'Serviço',
    serviceColor:   serviceColor ?? undefined,
    start,
    end,
    status,
    isPaid:                 b.isPaid ?? false,
    fromOnline:             b.fromOnline ?? false,
    hasProducts:            b.hasProducts ?? false,
    hasPlanIntent:          b.hasPlanIntent ?? false,     // @eligi:plan-intent-adapt
    hasNote:                b.hasNote ?? false,           // @eligi:booking-note-adapt
    professionalPreference: b.professionalPreference ?? false,
    hasClub:                b.hasClub ?? false,
    clubPastDue:            b.clubPastDue ?? false,       // @eligi:loyalty-adapt
    membershipExpired:      b.membershipExpired ?? false,
    seriesId:               b.seriesId ?? null,         // @eligi:series-adapt
    groupId:                b.groupId ?? null,          // @eligi:agenda-groupid-adapt
    extendedHours:          b.extendedHours ?? null,    // @eligi:pxh-adapt
    // @eligi:birthday-adapt -- ?? null e NAO ?? false: ausencia de data nao e 'dia 0'
    birthdayInDays:         b.birthdayInDays ?? null,
    birthdayAge:            b.birthdayAge    ?? null,
  }
}

// @eligi:vac-fe-closed-day — ferias no dia = coluna fechada. As 3 visoes ja listram a
// coluna inteira e marcam o card encaixado quando workingHours.open e false.
function asAgendaProfessional(p: AgendaProfessional): AgendaProfessional {
  return p.vacation ? { ...p, workingHours: { open: false, startTime: '00:00', endTime: '00:00' } } : p
}

// ─── Hook ────────────────────────────────────────────────────────────────────
export interface AgendaData {
  businessId:    string
  date:          string
  professionals: AgendaProfessional[]
  bookings:      AgendaBooking[]
}

export function useAgenda(date: string) {
  const [data,    setData]    = useState<AgendaData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState<string | null>(null)
  const reqRef = useRef(0)   // token p/ ignorar respostas obsoletas (troca rapida de dia)

  const fetchData = useCallback(async () => {
    const myReq = ++reqRef.current
    // Sem setLoading/setError sincrono antes do await (regra set-state-in-effect).
    // loading e true so no 1o load (estado inicial); refresh em background nao pisca.
    try {
      const res     = await api.get<ApiResponse>('/agenda/day', { params: { date } })
      if (myReq !== reqRef.current) return   // chegou tarde — outro dia ja foi pedido
      const payload = res.data?.data ?? (res.data as unknown as AgendaPayload)

      setData({
        businessId:    payload.businessId ?? '',
        date:          payload.date,
        professionals: (payload.professionals ?? []).map(asAgendaProfessional), // @eligi:vac-fe-adapt-use
        bookings:      (payload.bookings ?? []).map(adaptBooking),
      })
      setError(null)
    } catch (err) {
      if (myReq !== reqRef.current) return
      console.error('[useAgenda] Erro:', err)
      setError('Não foi possível carregar a agenda.')
      // preserva o ultimo data bom — nao zera em erro de refresh
    } finally {
      if (myReq === reqRef.current) setLoading(false)
    }
  }, [date])

  useEffect(() => { void fetchData() }, [fetchData])

  return { data, loading, error, refetch: fetchData }
}
