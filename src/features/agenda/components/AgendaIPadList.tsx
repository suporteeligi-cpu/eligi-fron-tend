'use client'
// src/features/agenda/components/AgendaIPadList.tsx
// Grade iPad — multi-coluna (como desktop) com touch events (como mobile).

import { useRef, useEffect, useLayoutEffect, useState, useCallback, useMemo } from 'react'
import { createPortal } from 'react-dom'
import dayjs from 'dayjs'

import BookingCard      from './BookingCard'
import BlockCard        from './BlockCard'
import SlotContextMenu  from './SlotContextMenu'
import BlockEditModal   from './BlockEditModal'
import ConfirmModal     from './shared/ConfirmModal'
import ProfAvatar       from './shared/ProfAvatar'
import OffHoursOverlay  from './shared/OffHoursOverlay'
import CurrentTimeLine  from './shared/CurrentTimeLine'
import PreviewGhost, { PreviewItem } from './shared/PreviewGhost'
import ZoomControl       from './shared/ZoomControl'
import HeatmapStrip      from './shared/HeatmapStrip'

import { AgendaProfessional, AgendaBooking, AgendaBlock } from '../types'
import { colors, agendaLayout } from '@/shared/theme'
import { useAgendaStore }    from '../hooks/useAgendaStore'
import { useCurrentTimeY }   from '../hooks/useCurrentTimeY'
import { useBookingActions } from '../hooks/useBookingActions'
import { useCardStyle }     from '@/hooks/useCardStyle'
import { resizeHandleInk }  from '../utils/contrast'
import { toMinutes, minutesToTime, snapToSlot, addMin, buildSlots, computeGridRange } from '../utils/time'
import { computeOverlapLayout, computeOffHoursOverlay, cardOffHoursSegments, uniqueBookings, blockLayoutItems, clipToWindow, blockLane } from '../utils/layout' // @eligi:bg-ipad-import
import { groupJoins, joinOf } from '../utils/groupJoin' // @eligi:card-a-join-import
import {
  SLOT_STEP, MIN_CARD_H_DESKTOP, MIN_DUR, COLLAPSED_COL_W,
  TOUCH_CANCEL_PX, TAP_MOVE_MAX, LONG_PRESS_MS, VIBRATE_DRAG_MS, VIBRATE_RESIZE_MS,
  DEFAULT_START_HOUR_DESKTOP, DEFAULT_END_HOUR_DESKTOP,
  EASE, Z,
} from '../constants'
import { WorkingHours } from './AgendaBoard'
import { vacationLabel, vacationNote } from '@/features/vacations/agenda' // @eligi:vac-fe-ipad-import
import { AvatarFlame, ExtendedRail, extendedMinutes, withExtended } from '@/features/extended-hours-pro/agenda'

// ─── Constantes locais ────────────────────────────────────────────────────────
const TIME_COL_W = agendaLayout.timeColWidth
const MIN_COL_W  = agendaLayout.minColWidth
const HEADER_H   = agendaLayout.headerHeight

// ─── Tipos de drag ────────────────────────────────────────────────────────────
interface MoveDrag {
  type:          'move'
  booking:       AgendaBooking
  fromProfId:    string
  fromTime:      string
  ghostHeight:   number
  /** Coluna alvo atual */
  currentProfId: string
  currentTime:   string
  /** Posição/largura da coluna atual no viewport (medido no touchStart e atualizado no touchmove) */
  colLeft:       number
  colWidth:      number
  /** ghostTop em px na grade (snapped) */
  ghostTop:      number
}
interface ResizeDrag {
  type:        'resize'
  booking:     AgendaBooking
  profId:      string
  ghostHeight: number
  currentEnd:  string
}
type ActiveDrag = MoveDrag | ResizeDrag

interface Props {
  professionals:    AgendaProfessional[]
  bookings:         AgendaBooking[]
  blocks:           AgendaBlock[]
  workingHours?:    WorkingHours
  onOpenBlockModal?:(time?: string, profId?: string) => void
  onDeleteBlock?:   (id: string) => Promise<void> | void // @eligi:bd-await-ipad-type
  onUpdateBlock?:   (block: AgendaBlock) => void
  collapsed:        string[]
  onToggleCollapse: (id: string) => void
  onReorderColumns: (ids: string[]) => void
  pxPerMin:         number
  onZoomIn:         () => void
  onZoomOut:        () => void
  canZoomIn:        boolean
  canZoomOut:       boolean
}

export default function AgendaIPadList({
  professionals, bookings, blocks, workingHours,
  onOpenBlockModal, onDeleteBlock, onUpdateBlock,
  pxPerMin, onZoomIn, onZoomOut, canZoomIn, canZoomOut,
  collapsed, onToggleCollapse, onReorderColumns,
}: Props) {
  const openCreate    = useAgendaStore(s => s.openCreate)
  const openView      = useAgendaStore(s => s.openView)
  const selectedDate  = useAgendaStore(s => s.selectedDate)
  const preview       = useAgendaStore(s => s.preview)

  // Densidade dinâmica (zoom): substitui as constantes SLOT_H/PX_PER_MIN.
  const PX_PER_MIN = pxPerMin
  const SLOT_H     = pxPerMin * SLOT_STEP
  const collapsedSet = useMemo(() => new Set(collapsed), [collapsed])

  const { savingId, pendingAction, setPendingAction, doReschedule, doResize } = useBookingActions(selectedDate)
  const cardStyle = useCardStyle()

  // ─── Range ─────────────────────────────────────────────────────────────────
  // Minutos (start/end) de bookings + ghost — esticam a janela pra fora do
  // expediente quando há agendamento manual fora de hora (senão o card some).
  const extraMinutes = useMemo(() => {
    const arr: number[] = []
    for (const b of bookings) arr.push(toMinutes(b.start), toMinutes(b.end))
    const ds = dayjs(selectedDate).format('YYYY-MM-DD')
    if (preview?.active && preview.date === ds) {
      if (preview.allItems?.length) {
        for (const it of preview.allItems) arr.push(toMinutes(it.startTime), toMinutes(it.endTime))
      } else {
        arr.push(toMinutes(preview.time), toMinutes(preview.time) + preview.duration)
      }
    }
    arr.push(...extendedMinutes(professionals)) // @eligi:pxh-fe-rail-range
    return arr
  }, [bookings, preview, selectedDate, professionals])

  const { startHour: START_HOUR, endHour: END_HOUR, startMin: START_MIN } = useMemo(
    () => computeGridRange(workingHours, { startHour: DEFAULT_START_HOUR_DESKTOP, endHour: DEFAULT_END_HOUR_DESKTOP }, extraMinutes),
    [workingHours, extraMinutes],
  )
  const SLOTS    = useMemo(() => buildSlots(START_HOUR, END_HOUR), [START_HOUR, END_HOUR])
  const TOTAL_H  = SLOTS.length * SLOT_H
  const currentY = useCurrentTimeY(START_MIN, PX_PER_MIN, END_HOUR)

  const unique = useMemo(() => uniqueBookings(bookings), [bookings])
  const joins  = useMemo(() => groupJoins(unique), [unique]) // @eligi:card-a-joins

  // ─── Refs DOM e estado de drag ─────────────────────────────────────────────
  const scrollRef     = useRef<HTMLDivElement>(null)
  const gridRef       = useRef<HTMLDivElement>(null)
  const dragRef       = useRef<ActiveDrag | null>(null)
  const longPressRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartRef = useRef<{ y: number; x: number; time: number } | null>(null)
  const tapBookingRef = useRef<AgendaBooking | null>(null)

  const [drag,        setDragState]  = useState<ActiveDrag | null>(null)
  const [hoverSlot,   setHoverSlot]  = useState<string | null>(null)
  const [ctxMenu,     setCtxMenu]    = useState<{ x: number; y: number; time: string; profId: string } | null>(null)
  const [editBlock,   setEditBlock]  = useState<AgendaBlock | null>(null)
  const [longPressId, setLongPressId] = useState<string | null>(null)

  function setDrag(next: ActiveDrag | null) {
    dragRef.current = next
    setDragState(next)
  }

  const dateStr = dayjs(selectedDate).format('YYYY-MM-DD')

  // ─── Scroll inicial + scroll p/ preview ────────────────────────────────────
  const didInitialScroll = useRef(false)
  useEffect(() => {
    if (didInitialScroll.current) return
    if (!scrollRef.current) return
    if (currentY < 0 && !workingHours) return
    didInitialScroll.current = true

    const target = currentY > 0
      ? Math.max(0, currentY - 60 * PX_PER_MIN)
      : workingHours?.open
        ? Math.max(0, (toMinutes(workingHours.startTime) - START_MIN - 60) * PX_PER_MIN)
        : 0
    scrollRef.current.scrollTop = target
  }, [currentY, workingHours, START_MIN, PX_PER_MIN])

  useEffect(() => {
    if (!preview?.active || !scrollRef.current) return
    const targetY = Math.max(0, (toMinutes(preview.time) - START_MIN - 60) * PX_PER_MIN)
    scrollRef.current.scrollTo({ top: targetY, behavior: 'smooth' })
  }, [preview?.time, preview?.active, START_MIN, PX_PER_MIN])

  // ─── Helpers (refs lidos só em event handlers) ─────────────────────────────
  const snapFromTouch = useCallback((clientY: number): number => {
    if (!scrollRef.current) return START_MIN
    const rect = scrollRef.current.getBoundingClientRect()
    const relY = clientY - rect.top + scrollRef.current.scrollTop - HEADER_H
    const absMin = START_MIN + relY / PX_PER_MIN
    return Math.max(START_MIN, Math.min(snapToSlot(absMin), END_HOUR * 60 - SLOT_STEP))
  }, [START_MIN, END_HOUR, PX_PER_MIN])

  const colInfoFromTouch = useCallback((clientX: number): { colIdx: number; colW: number; colLeft: number } => {
    const grid = gridRef.current
    if (!grid) return { colIdx: 0, colW: 0, colLeft: 0 }
    const cols = Array.from(grid.querySelectorAll<HTMLElement>('[data-prof-col]'))
    if (cols.length === 0) return { colIdx: 0, colW: 0, colLeft: 0 }
    let idx = -1
    for (let i = 0; i < cols.length; i++) {
      const r = cols[i].getBoundingClientRect()
      if (clientX >= r.left && clientX < r.right) { idx = i; break }
    }
    if (idx < 0) idx = clientX < cols[0].getBoundingClientRect().left ? 0 : cols.length - 1
    const rect = cols[idx].getBoundingClientRect()
    return { colIdx: idx, colW: rect.width, colLeft: rect.left }
  }, [])

  // ── Reorder de coluna (modelo B; no iPad = long-press no header) ──
  const colDragRef = useRef<{ id: string; pointerId: number; startX: number; startY: number; armed: boolean; active: boolean; targetIdx: number } | null>(null)
  const colLongPressRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const colClickSuppressRef = useRef(false)
  const [colDrag, setColDrag] = useState<{
    id: string; name: string; avatarUrl?: string
    ghostX: number; ghostY: number; dropX: number; gridTop: number; gridH: number; targetIdx: number
  } | null>(null)

  const colGeomFromX = useCallback((clientX: number) => {
    const grid = gridRef.current
    if (!grid) return null
    const rects = Array.from(grid.querySelectorAll<HTMLElement>('[data-prof-col]')).map(el => el.getBoundingClientRect())
    if (rects.length === 0) return null
    let targetIdx = rects.length
    for (let i = 0; i < rects.length; i++) {
      if (clientX < rects[i].left + rects[i].width / 2) { targetIdx = i; break }
    }
    const dropX = targetIdx === 0 ? rects[0].left : rects[targetIdx - 1].right
    const gr = grid.getBoundingClientRect()
    return { targetIdx, dropX, gridTop: gr.top, gridH: gr.height }
  }, [])

  const onColPointerDown = useCallback((e: React.PointerEvent, profId: string) => {
    colDragRef.current = { id: profId, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, armed: false, active: false, targetIdx: 0 }
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* noop */ }
    const startX = e.clientX, startY = e.clientY
    if (colLongPressRef.current) clearTimeout(colLongPressRef.current)
    colLongPressRef.current = setTimeout(() => {
      const d = colDragRef.current
      if (!d) return
      d.armed = true
      d.active = true
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(VIBRATE_DRAG_MS)
      const g = colGeomFromX(startX)
      const prof = professionals.find(p => p.id === d.id)
      if (g) {
        d.targetIdx = g.targetIdx
        setColDrag({ id: d.id, name: prof?.name ?? '', avatarUrl: prof?.avatarUrl, ghostX: startX, ghostY: startY, dropX: g.dropX, gridTop: g.gridTop, gridH: g.gridH, targetIdx: g.targetIdx })
      }
    }, LONG_PRESS_MS)
  }, [colGeomFromX, professionals])

  const onColPointerMove = useCallback((e: React.PointerEvent) => {
    const d = colDragRef.current
    if (!d) return
    if (!d.armed) {
      if (Math.abs(e.clientX - d.startX) > TOUCH_CANCEL_PX || Math.abs(e.clientY - d.startY) > TOUCH_CANCEL_PX) {
        if (colLongPressRef.current) { clearTimeout(colLongPressRef.current); colLongPressRef.current = null }
        try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch { /* noop */ }
        colDragRef.current = null
        colClickSuppressRef.current = true
        setTimeout(() => { colClickSuppressRef.current = false }, 0)
      }
      return
    }
    e.preventDefault()
    const g = colGeomFromX(e.clientX)
    if (!g) return
    d.targetIdx = g.targetIdx
    const prof = professionals.find(p => p.id === d.id)
    setColDrag({ id: d.id, name: prof?.name ?? '', avatarUrl: prof?.avatarUrl, ghostX: e.clientX, ghostY: e.clientY, dropX: g.dropX, gridTop: g.gridTop, gridH: g.gridH, targetIdx: g.targetIdx })
  }, [colGeomFromX, professionals])

  const onColPointerUp = useCallback((e: React.PointerEvent) => {
    if (colLongPressRef.current) { clearTimeout(colLongPressRef.current); colLongPressRef.current = null }
    const d = colDragRef.current
    colDragRef.current = null
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch { /* noop */ }
    setColDrag(null)
    if (!d || !d.active) return
    colClickSuppressRef.current = true
    setTimeout(() => { colClickSuppressRef.current = false }, 0)
    const ids = professionals.map(p => p.id)
    const from = ids.indexOf(d.id)
    if (from < 0) return
    ids.splice(from, 1)
    let to = d.targetIdx
    if (from < d.targetIdx) to -= 1
    to = Math.max(0, Math.min(to, ids.length))
    ids.splice(to, 0, d.id)
    onReorderColumns(ids)
  }, [professionals, onReorderColumns])

  // ─── Touch handlers ────────────────────────────────────────────────────────
  const onCardTouchStart = useCallback((
    e: React.TouchEvent, booking: AgendaBooking, profId: string, _cardTop: number, cardHeight: number,
  ) => {
    if ((e.target as HTMLElement).closest('.ip-rh')) return

    // [tapfix] limpa qualquer arming anterior (2o dedo num multitouch) p/ nao vazar timer virando drag-fantasma
    if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null }

    const touch = e.touches[0]
    touchStartRef.current = { y: touch.clientY, x: touch.clientX, time: Date.now() }
    tapBookingRef.current = booking
    setLongPressId(booking.id)

    longPressRef.current = setTimeout(() => {
      if (navigator.vibrate) navigator.vibrate(VIBRATE_DRAG_MS)
      setLongPressId(null)
      tapBookingRef.current = null

      const snapMin = snapFromTouch(touch.clientY)
      const { colIdx, colW, colLeft } = colInfoFromTouch(touch.clientX)
      const prof = professionals[colIdx]

      setDrag({
        type:'move', booking,
        fromProfId: profId,
        fromTime:   booking.start,
        ghostHeight: cardHeight,
        currentProfId: prof?.id ?? profId,
        currentTime:   minutesToTime(snapMin),
        colLeft:  colLeft + 4,
        colWidth: colW - 8,
        ghostTop: (snapMin - START_MIN) * PX_PER_MIN,
      })
    }, LONG_PRESS_MS)
  }, [professionals, snapFromTouch, colInfoFromTouch, START_MIN, PX_PER_MIN])

  const onCardTouchEnd = useCallback((e: React.TouchEvent) => {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    setLongPressId(null)

    const start   = touchStartRef.current
    const booking = tapBookingRef.current
    tapBookingRef.current = null

    // Drag em andamento -> o commit e do onTouchEnd do container; nao abre painel.
    if (dragRef.current || !start || !booking) return

    // [tapfix] veredito de tap medido AGORA (nao dependemos do touchMove ter zerado o ref):
    // 1 dedo, rapido (< LONG_PRESS_MS) e com deslocamento total pequeno.
    // Scroll move muito mais que TAP_MOVE_MAX; o jitter de tap no Android cabe dentro.
    const t       = e.changedTouches[0]
    const moved   = t ? Math.hypot(t.clientX - start.x, t.clientY - start.y) : 0
    const elapsed = Date.now() - start.time
    if (moved <= TAP_MOVE_MAX && elapsed < LONG_PRESS_MS) {
      // [tapfix2] Engole o burst de mouse sintetico (mousedown/mouseup/click) que o
      // browser dispara apos o touchEnd na MESMA coordenada do toque. Sem isso ele
      // cai no backdrop do BookingView recem-montado e fecha na hora. Capture no
      // window roda antes de tudo; once + timeout limpam o que sobrar (~500ms).
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
      const ghostEvents = ['mousedown', 'mouseup', 'click'] as const
      ghostEvents.forEach(t2 => window.addEventListener(t2, swallow, { capture: true, once: true }))
      window.setTimeout(() => ghostEvents.forEach(t2 => window.removeEventListener(t2, swallow, true)), 500)
      openView(booking)
    }
  }, [openView])

  const onResizePointerDown = useCallback((e: React.PointerEvent, booking: AgendaBooking, cardHeight: number) => {
    e.stopPropagation()
    e.preventDefault()
    // Cancela qualquer long-press pendente do card pai
    if (longPressRef.current) {
      clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    setLongPressId(null)
    tapBookingRef.current = null
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* noop */ }

    if (navigator.vibrate) navigator.vibrate(VIBRATE_RESIZE_MS)
    setDrag({
      type:'resize', booking,
      profId: booking.professionalId,
      ghostHeight: cardHeight,
      currentEnd:  booking.end,
    })
  }, [])

  const onResizePointerMove = useCallback((e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d || d.type !== 'resize') return
    if (!scrollRef.current) return
    const rect    = scrollRef.current.getBoundingClientRect()
    const scrollT = scrollRef.current.scrollTop
    const relY    = e.clientY - rect.top + scrollT - HEADER_H
    const endMin  = Math.max(
      toMinutes(d.booking.start) + MIN_DUR,
      Math.min(snapToSlot(START_MIN + relY / PX_PER_MIN), END_HOUR * 60),
    )
    const h = Math.max((endMin - toMinutes(d.booking.start)) * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
    setDrag({ ...d, ghostHeight: h, currentEnd: minutesToTime(endMin) })
  }, [START_MIN, END_HOUR, PX_PER_MIN])

  const onResizePointerEnd = useCallback(() => {
    const d = dragRef.current
    if (!d || d.type !== 'resize') return
    dragRef.current = null
    setDragState(null)
    if (d.currentEnd !== d.booking.end) {
      setPendingAction({
        type:'resize',
        title: `Confirmar alteração de\n${d.booking.start}–${d.booking.end} para ${d.booking.start}–${d.currentEnd}?`,
        confirmLabel: 'Salvar alteração',
        onConfirm: () => {
          setPendingAction(null)
          doResize(d.booking.id, d.booking, d.currentEnd)
        },
      })
    }
  }, [doResize, setPendingAction])

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0]

    // Cancela long-press + tap se moveu (= scroll)
    if (longPressRef.current && touchStartRef.current) {
      const dx = Math.abs(touch.clientX - touchStartRef.current.x)
      const dy = Math.abs(touch.clientY - touchStartRef.current.y)
      if (dx > TOUCH_CANCEL_PX || dy > TOUCH_CANCEL_PX) {
        // [tapfix] movimento curto so DESARMA o long-press (drag). O tap nao e mais
        // cancelado aqui; o veredito "foi tap?" vai pro touchEnd medindo o
        // deslocamento total start->fim (Android gera jitter > 8px ate em tap parado).
        clearTimeout(longPressRef.current)
        longPressRef.current = null
        setLongPressId(null)
      }
    }

    const d = dragRef.current
    if (!d) return
    e.preventDefault()

    if (d.type === 'move') {
      const snapMin = snapFromTouch(touch.clientY)
      const info = colInfoFromTouch(touch.clientX)
      const targetProf = professionals[info.colIdx]
      // Coluna recolhida não é alvo de drop → mantém o alvo/posição atuais
      const targetCollapsed = collapsedSet.has(targetProf?.id)
      setDrag({
        ...d,
        colLeft:  targetCollapsed ? d.colLeft  : info.colLeft + 4,
        colWidth: targetCollapsed ? d.colWidth : info.colW - 8,
        currentProfId: targetCollapsed ? d.currentProfId : (targetProf?.id ?? d.currentProfId),
        currentTime:   minutesToTime(snapMin),
        ghostTop: (snapMin - START_MIN) * PX_PER_MIN,
      })
      setHoverSlot(minutesToTime(snapMin))
      return
    }
  }, [professionals, snapFromTouch, colInfoFromTouch, START_MIN, PX_PER_MIN, collapsedSet])

  const onTouchEnd = useCallback(() => {
    if (longPressRef.current) {
      clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    setLongPressId(null)
    setHoverSlot(null)

    const d = dragRef.current
    dragRef.current = null
    setDragState(null)
    if (!d) return

    if (d.type === 'move' && (d.currentTime !== d.fromTime || d.currentProfId !== d.fromProfId)) {
      // @eligi:vac-fe-ipad-move — levar para quem esta de ferias pede confirmacao explicita
      const vacNote = d.currentProfId !== d.fromProfId
        ? vacationNote(professionals.find(p => p.id === d.currentProfId))
        : null
      setPendingAction({
        type:'move',
        title: `Confirmar alteração de\n${d.fromTime} para ${d.currentTime}?${vacNote ? `\n${vacNote}` : ''}`, // @eligi:vac-fe-ipad-title
        confirmLabel: vacNote ? 'Encaixar mesmo assim' : 'Salvar alteração', // @eligi:vac-fe-ipad-cta
        onConfirm: () => {
          setPendingAction(null)
          doReschedule(d.booking.id, d.currentTime, d.currentProfId, false)
        },
      })
    }
  }, [doReschedule, setPendingAction, professionals]) // @eligi:vac-fe-ipad-deps

  const isMove   = drag?.type === 'move'
  const isResize = drag?.type === 'resize'

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {pendingAction && (
        <ConfirmModal
          variant="centered"
          title={pendingAction.title}
          confirmLabel={pendingAction.confirmLabel}
          onConfirm={pendingAction.onConfirm}
          onCancel={() => setPendingAction(null)}
        />
      )}
      {ctxMenu && (
        <SlotContextMenu
          x={ctxMenu.x} y={ctxMenu.y} time={ctxMenu.time} profId={ctxMenu.profId}
          onClose={() => setCtxMenu(null)}
          onNewBooking={(t, p) => openCreate(t, p)}
          onNewBlock={(t, p) => onOpenBlockModal?.(t, p)}
        />
      )}
      {editBlock && (
        <BlockEditModal
          block={editBlock} professionals={professionals} bookings={bookings} /* @eligi:bg-ipad-em */
          onClose={() => setEditBlock(null)}
          onDeleted={async id => { await onDeleteBlock?.(id); setEditBlock(null) }} /* @eligi:bd-await-ipad-call */
          onUpdated={u  => { onUpdateBlock?.(u);  setEditBlock(null) }}
        />
      )}

      {/* Ghost flutuante durante move */}
      {isMove && drag.type === 'move' && createPortal(
        <IpadGhostFloater drag={drag} scrollRef={scrollRef} />,
        document.body,
      )}

      <div
        ref={scrollRef}
        style={{
          flex:1, minHeight:0, overflowY:'auto', overflowX:'auto',
          background: colors.background.page,
          fontFamily: 'var(--font-eligi-sans), system-ui, sans-serif',
          cursor: isMove ? 'grabbing' : isResize ? 'ns-resize' : 'default',
          userSelect: 'none', WebkitUserSelect: 'none',
          touchAction: drag ? 'none' : 'pan-y pan-x',
        }}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <style>{`
          .ip-slot{height:${SLOT_H}px; cursor:pointer; box-sizing:border-box; transition:background 0.1s ${EASE.smooth}}
          .ip-slot:active{background:${colors.red.subtle}!important}
          .ip-slot-hover{background:rgba(220,38,38,0.12)!important; border-top:2px solid ${colors.red.DEFAULT}!important; z-index:6; position:relative}
          .ip-hour{border-top:1px solid ${colors.gray.border}}
          .ip-half{border-top:1px dashed rgba(0,0,0,0.06)}
          .ip-5{border-top:1px solid transparent}
          /* @eligi:card-a-handle - aba na borda de baixo (metade fora do card): nunca sobre o texto */
          .ip-rh{position:absolute; bottom:-5px; left:50%; transform:translateX(-50%); width:64px; height:18px; display:flex; align-items:flex-end; justify-content:center; cursor:ns-resize; z-index:20; touch-action:none}
          .ip-rh::after{content:''; width:28px; height:7px; background:var(--rh-strong,rgba(0,0,0,0.58)); border:1.5px solid #fff; border-radius:4px; box-shadow:0 1px 3px rgba(0,0,0,0.2); transition:all 0.15s ${EASE.smooth}}
          .ip-rh:active::after{width:34px}
          @media (any-pointer: coarse){
            .ip-rh{width:72px; height:20px}
          }
          @keyframes ip-ring{from{outline-width:0px; outline-offset:0px; opacity:0} to{outline-width:3px; outline-offset:2px; opacity:1}}
          .ip-waiting{outline:3px solid ${colors.red.DEFAULT}; outline-offset:2px; border-radius:7px; animation:ip-ring ${LONG_PRESS_MS}ms ${EASE.smooth} forwards}
          @keyframes ip-pulse{0%{opacity:1} 50%{opacity:0.55} 100%{opacity:1}}
          .ip-waiting > div{animation:ip-pulse ${LONG_PRESS_MS}ms ${EASE.smooth} infinite}
        `}</style>

        <div
          ref={gridRef}
          style={{
            display:'grid',
            gridTemplateColumns: `${TIME_COL_W}px ${professionals.map(p => collapsedSet.has(p.id) ? `${COLLAPSED_COL_W}px` : `minmax(${MIN_COL_W}px, 1fr)`).join(' ')}`,
            minWidth: `${TIME_COL_W + professionals.reduce((w, p) => w + (collapsedSet.has(p.id) ? COLLAPSED_COL_W : MIN_COL_W), 0)}px`,
          }}
        >
          {/* Header canto — abriga o controle de zoom */}
          <div style={{
            height: HEADER_H, position:'sticky', top:0, zIndex: Z.headerSticky,
            background:'rgba(255,255,255,0.95)', backdropFilter:'blur(20px)',
            borderBottom:`1px solid ${colors.gray.border}`,
            borderRight:`1px solid ${colors.gray.border}`,
            display:'flex', alignItems:'center', justifyContent:'center',
          }}>
            <ZoomControl onZoomIn={onZoomIn} onZoomOut={onZoomOut} canIn={canZoomIn} canOut={canZoomOut} />
          </div>

          {/* Header profissionais (clique = recolher/expandir; long-press = reordenar) */}
          {professionals.map(p => {
            const isCollapsed = collapsedSet.has(p.id)
            return (
            <div key={p.id}
              onPointerDown={e => onColPointerDown(e, p.id)}
              onPointerMove={onColPointerMove}
              onPointerUp={onColPointerUp}
              onPointerCancel={onColPointerUp}
              onClick={() => { if (colClickSuppressRef.current) return; onToggleCollapse(p.id) }}
              title={isCollapsed ? `Expandir ${p.name}` : `Recolher ${p.name} · segure pra reordenar`}
              style={{
              height: HEADER_H, display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              touchAction:'none',
              position:'sticky', top:0, zIndex: Z.headerSticky,
              background:'rgba(255,255,255,0.95)', backdropFilter:'blur(20px)',
              borderBottom:`1px solid ${colors.gray.border}`,
              borderLeft:`1px solid ${colors.gray.border}`,
              fontWeight:600, fontSize:13, color:colors.gray['900'],
              cursor:'pointer', userSelect:'none', overflow:'hidden',
            }}>
              <span style={{ position:'relative', display:'inline-flex', flexShrink:0 }}>
                <ProfAvatar name={p.name} avatarUrl={p.avatarUrl} size={isCollapsed ? 22 : 30} />
                <AvatarFlame extended={p.extended} size={isCollapsed ? 12 : 14} />
              </span>
              {!isCollapsed && (
                <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:120 }}>
                  {p.name}
                </span>
              )}
            </div>
          )})}

          {/* Coluna horários */}
          <div style={{ position:'relative', zIndex:2, height: TOTAL_H }}>
            {SLOTS.map((time, i) => {
              const min = i * SLOT_STEP
              const isHour = min % 60 === 0
              const isHalf = min % 30 === 0 && !isHour
              return (
                <div key={time} style={{
                  height: SLOT_H, display:'flex', alignItems:'flex-start', justifyContent:'flex-end',
                  paddingRight:8, paddingTop:2, boxSizing:'border-box',
                  borderTop: isHour ? `1px solid ${colors.gray.border}` : isHalf ? '1px dashed rgba(0,0,0,0.07)' : '1px solid transparent',
                }}>
                  {isHour && (
                    <span style={{ fontSize:10, fontWeight:600, color:colors.gray.dimText, fontVariantNumeric:'tabular-nums', lineHeight:1 }}>
                      {time}
                    </span>
                  )}
                  {isHalf && (
                    <span style={{ fontSize:9, fontWeight:400, color:colors.gray.dimTextLight, fontVariantNumeric:'tabular-nums', lineHeight:1 }}>
                      {time}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          {/* Colunas profissionais */}
          {professionals.map(p => {
            const profBookings = unique.filter(b => b.professionalId === p.id)
            const profBlocks   = blocks.filter(bl => bl.professionalId === p.id)
            const layout       = computeOverlapLayout([...profBookings, ...blockLayoutItems(profBlocks)]) // @eligi:bg-ipad-layout
            const profHours    = withExtended(p.workingHours ?? workingHours, p.extended) // @eligi:pxh-fe-rail-ipad
            const offHours     = computeOffHoursOverlay({ workingHours: profHours, startMin: START_MIN, endHour: END_HOUR, totalH: TOTAL_H, pxPerMin: PX_PER_MIN })

            // FIX BUG #9: filtra preview corretamente
            // Se allItems existe (mesmo vazio), respeita o filtro por profId.
            // Senão (legacy single-item), usa preview.professionalId.
            const previewItems: PreviewItem[] = preview?.active && preview.date === dateStr
              ? (preview.allItems !== undefined
                ? preview.allItems.filter(it => it.profId === p.id)
                : preview.professionalId === p.id
                  ? [{
                      startTime: preview.time,
                      endTime:   addMin(preview.time, preview.duration),
                      duration:  preview.duration,
                      serviceName: preview.serviceName ?? '',
                      profId:    p.id,
                      clientName: preview.clientName,
                    }]
                  : [])
              : []

            const isCollapsed = collapsedSet.has(p.id)
            if (isCollapsed) return (
              <div key={p.id} data-prof-col={p.id} onClick={() => onToggleCollapse(p.id)}
                style={{
                  position:'relative', borderLeft:`1px solid ${colors.gray.border}`,
                  zIndex: Z.gridBase, height: TOTAL_H, cursor:'pointer', overflow:'hidden',
                }}>
                <HeatmapStrip bookings={profBookings} startMin={START_MIN} endHour={END_HOUR} totalH={TOTAL_H} pxPerMin={PX_PER_MIN} />
              </div>
            )
            return (
              <div key={p.id} data-prof-col={p.id} style={{
                position:'relative',
                borderLeft:`1px solid ${colors.gray.border}`,
                zIndex: Z.gridBase, height: TOTAL_H,
              }}>
                {/* Slots */}
                {SLOTS.map((time, i) => {
                  const min = i * SLOT_STEP
                  const isHour = min % 60 === 0
                  const isHalf = min % 30 === 0 && !isHour
                  const isHover = isMove && hoverSlot === time
                  return (
                    <div
                      key={time}
                      className={`ip-slot${isHover ? ' ip-slot-hover' : ''} ${isHour ? 'ip-hour' : isHalf ? 'ip-half' : 'ip-5'}`}
                      onClick={e => {
                        if (drag || longPressId) return
                        setCtxMenu({ x: e.clientX, y: e.clientY, time, profId: p.id })
                      }}
                    />
                  )
                })}

                <OffHoursOverlay
                  preH={offHours.preH} postTop={offHours.postTop}
                  postH={offHours.postH} closed={offHours.closed} totalH={TOTAL_H}
                  label={vacationLabel(p.vacation) /* @eligi:vac-fe-ipad-label */}
                />
                <ExtendedRail extended={p.extended} startMin={START_MIN} endMin={END_HOUR * 60} pxPerMin={PX_PER_MIN} zIndex={Z.offHoursOverlay} compact={professionals.length - collapsedSet.size > 4} />

                {/* Bloqueios */}
                {profBlocks.map(bl => {
                  const sMin = toMinutes(bl.startTime)
                  const eMin = toMinutes(bl.endTime)
                  // @eligi:bg-ipad-clip - recorta na janela visivel em vez de sumir
                  const clip = clipToWindow(sMin, eMin, START_MIN, END_HOUR * 60)
                  if (!clip) return null
                  const top    = (clip.start - START_MIN) * PX_PER_MIN
                  const height = Math.max((clip.end - clip.start) * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
                  const lane   = blockLane(layout, bl, 3)
                  const isLunch = bl.kind === 'LUNCH'
                  return (
                    <div key={bl.id} style={{
                      position:'absolute', top, left: lane.left, width: lane.width, height,
                      zIndex: Z.block, cursor:'pointer',
                    }}
                      role={isLunch ? undefined : 'button'} tabIndex={isLunch ? undefined : 0} /* @eligi:bg-ipad-a11y */
                      aria-label={isLunch ? undefined : `Editar bloqueio ${bl.startTime} às ${bl.endTime}`}
                      onClick={e => { e.stopPropagation(); setEditBlock(bl) }}
                      onKeyDown={e => { if (!isLunch && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setEditBlock(bl) } }}
                    >
                      <BlockCard block={bl} totalHeight={height} />
                    </div>
                  )
                })}

                {/* Agendamentos */}
                {profBookings.map(b => {
                  const sMin = toMinutes(b.start)
                  const eMin = toMinutes(b.end)
                  if (sMin < START_MIN || sMin >= END_HOUR * 60) return null
                  const dur   = Math.max(eMin - sMin, SLOT_STEP)
                  const top   = (sMin - START_MIN) * PX_PER_MIN
                  const baseH = Math.max(dur * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
                  const { col, totalCols } = layout.get(b.id) ?? { col: 0, totalCols: 1 }
                  const frac  = 1 / totalCols
                  const left  = `calc(${col * frac * 100}% + 3px)`
                  const width = `calc(${frac * 100}% - ${col === totalCols - 1 ? 6 : 3}px)`

                  const isThisMove   = drag?.type === 'move'   && drag.booking.id === b.id
                  const isThisResize = drag?.type === 'resize' && drag.booking.id === b.id
                  const isSaving     = savingId === b.id
                  const isWaiting    = longPressId === b.id
                  const height = isThisResize && drag.type === 'resize' ? drag.ghostHeight : baseH
                  const rh = resizeHandleInk(cardStyle, b.serviceColor, b.status === 'NO_SHOW')

                  return (
                    <div key={b.id} style={{
                      position:'absolute', top, left, width, height,
                      zIndex: isThisMove ? 0 : Z.booking,
                      ['--rh-base'   as string]: rh.base,
                      ['--rh-strong' as string]: rh.strong,
                      opacity: isThisMove ? 0.2 : isSaving ? 0.55 : 1,
                      transition: isThisResize ? 'height 0s' : `opacity 0.2s ${EASE.smooth}`,
                      touchAction:'none',
                    }}
                      onTouchStart={e => onCardTouchStart(e, b, p.id, top, baseH)}
                      onTouchEnd={onCardTouchEnd}
                    >
                      {isThisMove ? (
                        <div style={{
                          width:'100%', height:'100%', borderRadius:7,
                          background:'rgba(220,38,38,0.10)',
                          border:`2px dashed ${colors.red.border}`,
                        }} />
                      ) : (
                        <div className={isWaiting ? 'ip-waiting' : ''} style={{ width:'100%', height:'100%' }}>
                          <BookingCard booking={b} totalHeight={height} narrow={totalCols > 1} join={joinOf(joins, b.id)} /* @eligi:card-c-ipad-narrow */ />
                        </div>
                      )}

                      {!isThisMove && (height > 18 || isThisResize) && (
                        <div
                          className="ip-rh"
                          onPointerDown={e => onResizePointerDown(e, b, baseH)}
                          onPointerMove={onResizePointerMove}
                          onPointerUp={onResizePointerEnd}
                          onPointerCancel={onResizePointerEnd}
                        />
                      )}

                      {isThisResize && drag.type === 'resize' && (
                        <div style={{
                          position:'absolute', bottom:-18, left:0, right:0, textAlign:'center',
                          fontSize:10, fontWeight:700, color: colors.red.DEFAULT,
                          pointerEvents:'none', fontVariantNumeric:'tabular-nums',
                          textShadow:'0 1px 3px rgba(255,255,255,0.9)', zIndex:50,
                        }}>
                          {drag.currentEnd}
                        </div>
                      )}

                      {cardOffHoursSegments({ top, height, preH: offHours.preH, postTop: offHours.postTop, closed: offHours.closed }).map((s, si) => (
                        <div key={`oh-${si}`} style={{
                          position:'absolute', left:0, right:0, top:s.top, height:s.height,
                          zIndex: Z.offHoursAbove, pointerEvents:'none', borderRadius:6,
                          background:'repeating-linear-gradient(-45deg,rgba(220,38,38,0.16) 0px,rgba(220,38,38,0.16) 4px,transparent 4px,transparent 11px)',
                        }} />
                      ))}
                    </div>
                  )
                })}

                {/* Preview ghost */}
                {previewItems.map((it, gi) => {
                  const sMin = toMinutes(it.startTime)
                  if (sMin < START_MIN || sMin >= END_HOUR * 60) return null
                  const top  = (sMin - START_MIN) * PX_PER_MIN
                  const h    = Math.max(it.duration * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
                  return <PreviewGhost key={`pv-${gi}`} item={it} top={top} height={h} inset={3} radius={7} />
                })}

                {dayjs(selectedDate).isSame(dayjs(), 'day') && <CurrentTimeLine y={currentY} />}
              </div>
            )
          })}
        </div>
      </div>

      {colDrag && (
        <>
          <div style={{
            position:'fixed', left: colDrag.dropX - 1.5, top: colDrag.gridTop, height: colDrag.gridH,
            width: 3, background: colors.red.DEFAULT, borderRadius: 2,
            zIndex: Z.ghostTouch, pointerEvents:'none',
          }} />
          <div style={{
            position:'fixed', left: colDrag.ghostX + 12, top: colDrag.ghostY - 16,
            display:'flex', alignItems:'center', gap:6, padding:'6px 11px',
            background:'rgba(255,255,255,0.97)', border:`1px solid ${colors.gray.border}`,
            borderRadius: 8, zIndex: Z.ghostTouch, pointerEvents:'none',
            fontSize:13, fontWeight:600, color: colors.gray['900'],
          }}>
            <ProfAvatar name={colDrag.name} avatarUrl={colDrag.avatarUrl} size={22} />
            {colDrag.name}
          </div>
        </>
      )}
    </>
  )
}

// ─── IpadGhostFloater ─────────────────────────────────────────────────────────
// Mesma estratégia do mobile: useLayoutEffect + DOM mutation direta.
// Atualiza top via scroll listener — sem ref-access em render.
function IpadGhostFloater({ drag, scrollRef }: {
  drag:      MoveDrag
  scrollRef: React.RefObject<HTMLDivElement | null>
}) {
  const elRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const node = elRef.current
    const container = scrollRef.current
    if (!node || !container) return

    function syncTop() {
      if (!node || !container) return
      const rect = container.getBoundingClientRect()
      // top = topo do scroll + headerH (sticky) + ghostTop (em coordenadas de grade) - scrollTop
      node.style.top = `${rect.top + HEADER_H + drag.ghostTop - container.scrollTop}px`
    }

    syncTop()
    container.addEventListener('scroll', syncTop, { passive: true })
    window.addEventListener('resize', syncTop)
    return () => {
      container.removeEventListener('scroll', syncTop)
      window.removeEventListener('resize', syncTop)
    }
  }, [drag.ghostTop, scrollRef])

  return (
    <div
      ref={elRef}
      style={{
        position:'fixed',
        left: drag.colLeft,
        top:  0,  // sobrescrito pelo useLayoutEffect
        width:  drag.colWidth,
        height: drag.ghostHeight,
        zIndex: Z.ghostTouch,
        pointerEvents:'none',
        filter:'drop-shadow(0 14px 36px rgba(0,0,0,0.32))',
        willChange:'transform',
        transform:'translate3d(0,0,0) scale(1.03)',
        transition:'top 0.06s ease, left 0.06s ease, width 0.06s ease',
        opacity:0.92,
      }}
    >
      <BookingCard booking={drag.booking} totalHeight={drag.ghostHeight} />
      <div style={{
        position:'absolute', bottom:-26, left:'50%',
        transform:'translateX(-50%)',
        background:'rgba(220,38,38,0.94)', color:'#fff',
        fontSize:12, fontWeight:800, fontVariantNumeric:'tabular-nums',
        padding:'4px 12px', borderRadius:8, whiteSpace:'nowrap',
        boxShadow:'0 4px 12px rgba(220,38,38,0.42)',
      }}>
        {drag.currentTime}
      </div>
    </div>
  )
}
