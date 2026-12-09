'use client'
// src/features/agenda/components/AgendaGrid.tsx
// Grade desktop — mouse + drag/resize, com click vs drag bem distinto.
// Geometria de coluna unificada via gridRef (corrige drag entre colunas com scroll horizontal).

import { useRef, useEffect, useState, useCallback, useMemo } from 'react'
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
import ZoomControl  from './shared/ZoomControl'
import HeatmapStrip from './shared/HeatmapStrip'
import { AgendaProfessional, AgendaBooking, AgendaBlock } from '../types'
import { colors, agendaLayout } from '@/shared/theme'
import { useAgendaStore }   from '../hooks/useAgendaStore'
import { useAuth }          from '@/hooks/useAuth'
import { useCurrentTimeY }  from '../hooks/useCurrentTimeY'
import { useBookingActions } from '../hooks/useBookingActions'
import { useCardStyle }     from '@/hooks/useCardStyle'
import { resizeHandleInk }  from '../utils/contrast'
import { toMinutes, minutesToTime, snapToSlot, addMin, buildSlots, computeGridRange } from '../utils/time'
import { computeOverlapLayout, computeOffHoursOverlay, cardOffHoursSegments, uniqueBookings, blockLayoutItems, clipToWindow, blockLane } from '../utils/layout' // @eligi:bg-grid-import
import { groupJoins, joinOf } from '../utils/groupJoin' // @eligi:card-a-join-import
import {
  SLOT_STEP, MIN_CARD_H_DESKTOP, MIN_DUR, COLLAPSED_COL_W,
  DRAG_THRESHOLD_PX, DEFAULT_START_HOUR_DESKTOP, DEFAULT_END_HOUR_DESKTOP,
  EASE, Z,
} from '../constants'
import { WorkingHours } from './AgendaBoard'
import { vacationLabel, vacationNote } from '@/features/vacations/agenda' // @eligi:vac-fe-grid-import
import { AvatarFlame, ExtendedRail, extendedLabel, extendedMinutes, withExtended } from '@/features/extended-hours-pro/agenda'

// ─── Constantes de layout ─────────────────────────────────────────────────────
const TIME_COL_W = agendaLayout.timeColWidth
const MIN_COL_W  = agendaLayout.minColWidth
const HEADER_H   = agendaLayout.headerHeight

// ─── Tipos de drag ────────────────────────────────────────────────────────────
interface MoveDrag {
  type:           'move'
  bookingId:      string
  booking:        AgendaBooking
  fromProfId:     string
  fromTime:       string
  ghostHeight:    number
  ghostWidth:     number
  ghostLeft:      number  // posição X no viewport (px) — já considera scroll
  ghostTop:       number  // posição Y no viewport (px) — segue o mouse
  offsetY:        number  // distância do mouse ao topo do card
  currentProfId:  string
  currentTime:    string
  mouseX:         number
  mouseY:         number
  startX:         number  // posição inicial do mouse (pra threshold)
  startY:         number
  isActive:       boolean
}
interface ResizeDrag {
  type:        'resize'
  bookingId:   string
  booking:     AgendaBooking
  profId:      string
  ghostHeight: number
  currentEnd:  string
}
type ActiveDrag = MoveDrag | ResizeDrag

interface ContextMenu { x: number; y: number; time: string; profId: string }

interface Props {
  professionals:    AgendaProfessional[]
  bookings:         AgendaBooking[]
  blocks:           AgendaBlock[]
  workingHours?:    WorkingHours
  onOpenBlockModal?:(time?: string, profId?: string) => void
  onDeleteBlock?:   (id: string) => Promise<void> | void // @eligi:bd-await-grid-type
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

export default function AgendaGrid({
  professionals, bookings, blocks, workingHours,
  onOpenBlockModal, onDeleteBlock, onUpdateBlock,
  collapsed, onToggleCollapse, onReorderColumns,
  pxPerMin, onZoomIn, onZoomOut, canZoomIn, canZoomOut,
}: Props) {
  const openCreate    = useAgendaStore(s => s.openCreate)
  const openView      = useAgendaStore(s => s.openView)
  const selectedDate  = useAgendaStore(s => s.selectedDate)
  const preview       = useAgendaStore(s => s.preview)

  // Densidade dinâmica (zoom): substitui as constantes SLOT_H/PX_PER_MIN.
  const PX_PER_MIN = pxPerMin
  const SLOT_H     = pxPerMin * SLOT_STEP

  const { savingId, pendingAction, setPendingAction, doReschedule, doResize } = useBookingActions(selectedDate)
  const cardStyle = useCardStyle()

  // Refs DOM
  const scrollRef = useRef<HTMLDivElement>(null)
  const gridRef   = useRef<HTMLDivElement>(null)


  // ── Spotlight helpers ────────────────────────────────────────────────────
  const collapsedSet = useMemo(() => new Set(collapsed), [collapsed])

  function colStyle(profId: string): React.CSSProperties {
    if (collapsedSet.has(profId)) return {
      flex: `0 0 ${COLLAPSED_COL_W}px`, width: COLLAPSED_COL_W, minWidth: COLLAPSED_COL_W, maxWidth: COLLAPSED_COL_W,
      transition: 'flex 260ms cubic-bezier(.4,0,.2,1)',
    }
    return { flex: 1, minWidth: MIN_COL_W, transition: 'flex 260ms cubic-bezier(.4,0,.2,1)' }
  }

  // Scroll automático para a coluna do funcionário ao montar
  const { user: authUser } = useAuth()
  useEffect(() => {
    if (!authUser?.professionalId || !scrollRef.current || professionals.length === 0) return
    const profIndex = professionals.findIndex(p => p.id === authUser.professionalId)
    if (profIndex < 0) return
    // TIME_COL_W + (profIndex * MIN_COL_W) = posição X da coluna
    const targetX = TIME_COL_W + profIndex * MIN_COL_W
    scrollRef.current.scrollLeft = targetX
  }, [authUser?.professionalId, professionals])

  // ─── Range de horas ────────────────────────────────────────────────────────
  // Minutos (start/end) de bookings + ghost de criação — esticam a janela pra
  // fora do expediente quando há agendamento manual fora de hora (senão some).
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

  // dragRef é a fonte da verdade; setDrag só pra forçar re-render visual.
  const dragRef = useRef<ActiveDrag | null>(null)
  const [drag, setDragState] = useState<ActiveDrag | null>(null)
  function setDrag(next: ActiveDrag | null) {
    dragRef.current = next
    setDragState(next)
  }

  const [hoverSlot,    setHoverSlot]    = useState<string | null>(null)
  const [hoverProfId,  setHoverProfId]  = useState<string | null>(null)
  const [ctxMenu,      setCtxMenu]      = useState<ContextMenu | null>(null)
  const [editBlock,    setEditBlock]    = useState<AgendaBlock | null>(null)

  // ─── GEOMETRIA UNIFICADA ────────────────────────────────────────────────────
  // Fonte única de verdade: gridRef (largura REAL renderizada, inclui scroll).
  // Retorna a largura de cada coluna de profissional e a origem X (left do grid no viewport).
  const getColRects = useCallback((): DOMRect[] => {
    const grid = gridRef.current
    if (!grid) return []
    return Array.from(grid.querySelectorAll<HTMLElement>('[data-prof-col]')).map(el => el.getBoundingClientRect())
  }, [])

  // ── Reorder de coluna (modelo B; no desktop = arrasta o header direto) ──
  const colDragRef = useRef<{ id: string; pointerId: number; startX: number; active: boolean; targetIdx: number } | null>(null)
  const colClickSuppressRef = useRef(false)
  const [colDrag, setColDrag] = useState<{
    id: string; name: string; avatarUrl?: string
    ghostX: number; ghostY: number; dropX: number; gridTop: number; gridH: number; targetIdx: number
  } | null>(null)

  const onColPointerDown = useCallback((e: React.PointerEvent, profId: string) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    colDragRef.current = { id: profId, pointerId: e.pointerId, startX: e.clientX, active: false, targetIdx: 0 }
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* noop */ }
  }, [])

  const onColPointerMove = useCallback((e: React.PointerEvent) => {
    const d = colDragRef.current
    if (!d) return
    if (!d.active && Math.abs(e.clientX - d.startX) <= DRAG_THRESHOLD_PX) return
    e.preventDefault()
    const grid = gridRef.current
    const rects = getColRects()
    if (!grid || rects.length === 0) return
    d.active = true
    let targetIdx = rects.length
    for (let i = 0; i < rects.length; i++) {
      if (e.clientX < rects[i].left + rects[i].width / 2) { targetIdx = i; break }
    }
    d.targetIdx = targetIdx
    const dropX = targetIdx === 0 ? rects[0].left : rects[targetIdx - 1].right
    const gr = grid.getBoundingClientRect()
    const prof = professionals.find(p => p.id === d.id)
    setColDrag({
      id: d.id, name: prof?.name ?? '', avatarUrl: prof?.avatarUrl,
      ghostX: e.clientX, ghostY: e.clientY, dropX, gridTop: gr.top, gridH: gr.height, targetIdx,
    })
  }, [getColRects, professionals])

  const onColPointerUp = useCallback((e: React.PointerEvent) => {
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

  // Converte clientY do mouse → minuto snapped na grade
  const yToSnappedMin = useCallback((clientY: number): number => {
    const grid = gridRef.current
    if (!grid) return START_MIN
    const rect = grid.getBoundingClientRect()
    // relY relativo ao topo da área de slots (abaixo do header)
    const relY = clientY - rect.top - HEADER_H
    const absMin = START_MIN + relY / PX_PER_MIN
    return Math.max(START_MIN, Math.min(snapToSlot(absMin), END_HOUR * 60 - SLOT_STEP))
  }, [START_MIN, END_HOUR, PX_PER_MIN])

  // Converte clientX do mouse → índice da coluna de profissional
  const xToColIdx = useCallback((clientX: number): number => {
    const rects = getColRects()
    if (rects.length === 0) return 0
    let idx = -1
    for (let i = 0; i < rects.length; i++) {
      if (clientX >= rects[i].left && clientX < rects[i].right) { idx = i; break }
    }
    if (idx < 0) idx = clientX < rects[0].left ? 0 : rects.length - 1
    if (collapsedSet.has(professionals[idx]?.id)) return -1
    return idx
  }, [getColRects, collapsedSet, professionals])

  // ─── Scroll inicial / scroll para preview ──────────────────────────────────
  useEffect(() => {
    if (!preview?.active || !scrollRef.current) return
    const targetY = Math.max(0, (toMinutes(preview.time) - START_MIN - 60) * PX_PER_MIN)
    scrollRef.current.scrollTo({ top: targetY, behavior: 'smooth' })
  }, [preview?.time, preview?.active, START_MIN, PX_PER_MIN])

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

  // ─── Mousedown no card → inicia candidato a drag ────────────────────────────
  const onCardMouseDown = useCallback((
    e: React.MouseEvent, booking: AgendaBooking, profId: string, cardTop: number, cardHeight: number,
  ) => {
    e.preventDefault()
    e.stopPropagation()

    const profIdx   = professionals.findIndex(p => p.id === profId)
    const colRect   = getColRects()[profIdx]
    const colW      = colRect ? colRect.width : MIN_COL_W
    const ghostLeft = (colRect ? colRect.left : 0) + 4

    // Top do card na tela = top do grid + header + posição do card - scroll
    const grid = gridRef.current
    const scrollTop = scrollRef.current?.scrollTop ?? 0
    const cardTopScreen = (grid?.getBoundingClientRect().top ?? 0) + HEADER_H + cardTop - scrollTop
    const offsetY = Math.max(0, e.clientY - cardTopScreen)

    setDrag({
      type: 'move',
      bookingId: booking.id,
      booking,
      fromProfId: profId,
      fromTime:   booking.start,
      ghostHeight: cardHeight,
      ghostWidth:  colW - 8,
      ghostLeft,
      ghostTop:   e.clientY - offsetY,
      offsetY,
      currentProfId: profId,
      currentTime:   booking.start,
      mouseX: e.clientX,
      mouseY: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      isActive: false,
    })
  }, [professionals, getColRects])

  const onCardClick = useCallback((e: React.MouseEvent, booking: AgendaBooking) => {
    e.stopPropagation()
    if (dragRef.current?.type === 'move' && dragRef.current.isActive) return
    openView(booking)
  }, [openView])

  const onResizePointerDown = useCallback((
    e: React.PointerEvent, booking: AgendaBooking, profId: string,
    _cardTop: number, cardHeight: number,
  ) => {
    e.preventDefault()
    e.stopPropagation()
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* noop */ }
    setDrag({
      type: 'resize',
      bookingId: booking.id,
      booking,
      profId,
      ghostHeight: cardHeight,
      currentEnd:  booking.end,
    })
  }, [])

  const onResizePointerMove = useCallback((e: React.PointerEvent) => {
    const d = dragRef.current
    if (!d || d.type !== 'resize') return
    const endMin = Math.max(
      toMinutes(d.booking.start) + MIN_DUR,
      Math.min(yToSnappedMin(e.clientY), END_HOUR * 60),
    )
    const h = Math.max((endMin - toMinutes(d.booking.start)) * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
    const next: ResizeDrag = { ...d, ghostHeight: h, currentEnd: minutesToTime(endMin) }
    dragRef.current = next
    setDragState(next)
  }, [yToSnappedMin, END_HOUR, PX_PER_MIN])

  const onResizePointerEnd = useCallback(() => {
    const d = dragRef.current
    if (!d || d.type !== 'resize') return
    dragRef.current = null
    setDragState(null)
    if (d.currentEnd !== d.booking.end) {
      setPendingAction({
        type: 'resize',
        title: `Alterar duração para\n${d.booking.start}–${d.currentEnd}?`,
        confirmLabel: 'Salvar alteração',
        onConfirm: () => {
          setPendingAction(null)
          doResize(d.bookingId, d.booking, d.currentEnd)
        },
      })
    }
  }, [doResize, setPendingAction])

  // ─── Listeners globais de mouse ─────────────────────────────────────────────
  useEffect(() => {
    function onMouseMove(e: MouseEvent) {
      const d = dragRef.current
      if (!d || !gridRef.current) return

      if (d.type === 'move') {
        // threshold a partir da posição INICIAL (startX/startY), não da última
        const dx = Math.abs(e.clientX - d.startX)
        const dy = Math.abs(e.clientY - d.startY)
        const isActive = d.isActive || dx > DRAG_THRESHOLD_PX || dy > DRAG_THRESHOLD_PX

        const snapMin = yToSnappedMin(e.clientY)
        // Booking finalizado (COMPLETED/NO_SHOW) NÃO troca de coluna —
        // trava no profissional de origem pra proteger venda/comissão atreladas.
        const lockColumn = d.booking.status !== 'CONFIRMED'
        const rawIdx  = lockColumn
          ? professionals.findIndex(p => p.id === d.fromProfId)
          : xToColIdx(e.clientX)
        // rawIdx < 0 = sobre coluna recolhida (não é alvo) → mantém o alvo atual
        const keepIdx = rawIdx < 0 ? professionals.findIndex(p => p.id === d.currentProfId) : rawIdx
        const safeColIdx = keepIdx < 0 ? 0 : keepIdx
        const prof    = professionals[safeColIdx]
        const colRect = getColRects()[safeColIdx]
        const colW    = colRect ? colRect.width : MIN_COL_W

        const next: MoveDrag = {
          ...d,
          ghostLeft:     (colRect ? colRect.left : 0) + 4,
          ghostTop:      e.clientY - d.offsetY,
          ghostWidth:    colW - 8,
          currentProfId: prof?.id ?? d.currentProfId,
          currentTime:   minutesToTime(snapMin),
          mouseX: e.clientX,
          mouseY: e.clientY,
          isActive,
        }
        dragRef.current = next
        setDragState(next)
        if (isActive) {
          setHoverSlot(minutesToTime(snapMin))
          setHoverProfId(prof?.id ?? null)
        } else {
          setHoverSlot(null)
          setHoverProfId(null)
        }
        return
      }
    }

    function onMouseUp() {
      const d = dragRef.current
      dragRef.current = null
      setDragState(null)
      setHoverSlot(null)
      setHoverProfId(null)
      if (!d) return

      if (d.type === 'move') {
        if (!d.isActive) return  // foi click, não drag
        // Nada mudou → não faz nada
        if (d.currentTime === d.fromTime && d.currentProfId === d.fromProfId) return

        const sameProf = d.currentProfId === d.fromProfId
        const target   = professionals.find(p => p.id === d.currentProfId)
        const profName = target?.name
        // @eligi:vac-fe-grid-move — levar para quem esta de ferias pede confirmacao explicita
        const vacNote  = sameProf ? null : vacationNote(target)
        const title = sameProf
          ? `Mover de ${d.fromTime} para ${d.currentTime}?`
          : `Mover para ${profName ?? 'outro profissional'}\nàs ${d.currentTime}?${vacNote ? `\n${vacNote}` : ''}` // @eligi:vac-fe-grid-title

        setPendingAction({
          type: 'move',
          title,
          confirmLabel: vacNote ? 'Encaixar mesmo assim' : 'Salvar alteração', // @eligi:vac-fe-grid-cta
          onConfirm: () => {
            setPendingAction(null)
            doReschedule(d.bookingId, d.currentTime, d.currentProfId, false)
          },
        })
        return
      }
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup',   onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup',   onMouseUp)
    }
  }, [professionals, END_HOUR, doReschedule, doResize, setPendingAction, yToSnappedMin, xToColIdx, getColRects])

  const isMove        = drag?.type === 'move'
  const isResize      = drag?.type === 'resize'
  const isMovingReal  = isMove && drag?.type === 'move' && drag.isActive
  const dateStr       = dayjs(selectedDate).format('YYYY-MM-DD')

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {pendingAction && (
        <ConfirmModal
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
          block={editBlock} professionals={professionals} bookings={bookings} /* @eligi:bg-grid-em */
          onClose={() => setEditBlock(null)}
          onDeleted={async id => { await onDeleteBlock?.(id); setEditBlock(null) }} /* @eligi:bd-await-grid-call */
          onUpdated={u  => { onUpdateBlock?.(u);  setEditBlock(null) }}
        />
      )}

      <div
        ref={scrollRef}
        style={{
          flex:1, minHeight:0, overflowY:'auto', overflowX:'auto',
          background: colors.background.page,
          fontFamily: 'var(--font-eligi-sans), system-ui, sans-serif',
          cursor: isMovingReal ? 'grabbing' : isResize ? 'ns-resize' : 'default',
          userSelect: drag ? 'none' : 'auto',
        }}
      >
        <style>{`
          .ag-slot{height:${SLOT_H}px;cursor:pointer;box-sizing:border-box;transition:background 0.1s ${EASE.smooth}}
          .ag-slot:hover{background:${colors.red.subtle}}
          .ag-slot-hover{background:rgba(220,38,38,0.12)!important;border-top:2px solid ${colors.red.DEFAULT}!important;z-index:6;position:relative}
          .ag-hour{border-top:1px solid ${colors.gray.border}}
          .ag-half{border-top:1px dashed rgba(0,0,0,0.06)}
          .ag-5{border-top:1px solid transparent}
          /* @eligi:card-a-handle - direcao A: a alca nao fica mais por cima do texto.
             Mouse: escondida, aparece ao passar o mouse no card, como aba na borda de baixo.
             Toque: sempre visivel, metade dentro e metade fora do card. */
          .ag-rh{position:absolute;bottom:-6px;left:50%;transform:translateX(-50%);width:44px;height:12px;display:flex;align-items:center;justify-content:center;cursor:ns-resize;z-index:20;touch-action:none;opacity:0;transition:opacity 0.12s ${EASE.smooth}}
          .ag-rh::after{content:'';width:26px;height:6px;background:var(--rh-strong,rgba(0,0,0,0.58));border:1.5px solid #fff;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,0.2)}
          .ag-card-hover:hover .ag-rh,.ag-rh.on{opacity:1}
          @media (any-pointer: coarse){
            .ag-rh{opacity:1;width:64px;height:18px;bottom:-5px;align-items:flex-end}
          }
          .ag-card-hover{cursor:grab}
          .ag-card-hover:active{cursor:grabbing}
          .ag-col-target{background:rgba(220,38,38,0.04)!important}
        `}</style>

        <div
          ref={gridRef}
          style={{
            display: 'flex',
            minWidth: `${TIME_COL_W + professionals.length * MIN_COL_W}px`,
          }}
        >
          {/* Coluna horários */}
          <div style={{ display:'flex', flexDirection:'column' }}>
            {/* Header da coluna de tempo — sticky, abriga o controle de zoom */}
            <div style={{
              height: HEADER_H, flexShrink: 0,
              position: 'sticky', top: 0, zIndex: Z.headerSticky,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(20px)',
              borderBottom: `1px solid ${colors.gray.border}`,
            }}>
              <ZoomControl onZoomIn={onZoomIn} onZoomOut={onZoomOut} canIn={canZoomIn} canOut={canZoomOut} />
            </div>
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
          </div>

          {/* Colunas profissionais */}
          {professionals.map(p => {
            const profBookings = unique.filter(b => b.professionalId === p.id)
            const profBlocks   = blocks.filter(bl => bl.professionalId === p.id)
            const layout       = computeOverlapLayout([...profBookings, ...blockLayoutItems(profBlocks)]) // @eligi:bg-grid-layout
            const profHours    = withExtended(p.workingHours ?? workingHours, p.extended) // @eligi:pxh-fe-rail-grid
            const offHours     = computeOffHoursOverlay({ workingHours: profHours, startMin: START_MIN, endHour: END_HOUR, totalH: TOTAL_H, pxPerMin: PX_PER_MIN })
            const isColTarget  = isMovingReal && hoverProfId === p.id && hoverProfId !== drag?.fromProfId

            const previewItems: PreviewItem[] = preview?.active && preview.date === dateStr
              ? (preview.allItems?.length
                ? preview.allItems.filter(it => it.profId === p.id)
                : preview.professionalId === p.id
                  ? [{ startTime: preview.time, endTime: addMin(preview.time, preview.duration), duration: preview.duration, serviceName: preview.serviceName ?? '', profId: p.id, clientName: preview.clientName }]
                  : [])
              : []

            const isCollapsed = collapsedSet.has(p.id)
            if (isCollapsed) return (
              <div key={p.id} data-prof-col={p.id}
                onPointerDown={e => onColPointerDown(e, p.id)}
                onPointerMove={onColPointerMove}
                onPointerUp={onColPointerUp}
                onPointerCancel={onColPointerUp}
                onClick={() => { if (colClickSuppressRef.current) return; onToggleCollapse(p.id) }}
                title={`Expandir ${p.name} · arraste pra reordenar`}
                style={{
                  ...colStyle(p.id),
                  display: 'flex', flexDirection: 'column',
                  borderLeft: `1px solid ${colors.gray.border}`,
                  overflow: 'hidden', cursor: 'pointer',
                }}>
                <div style={{
                  height: HEADER_H, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  position: 'sticky', top: 0, zIndex: Z.headerSticky,
                  background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(20px)',
                  borderBottom: `1px solid ${colors.gray.border}`,
                }}>
                  <span style={{ position: 'relative', display: 'inline-flex' }}>
                    <ProfAvatar name={p.name} avatarUrl={p.avatarUrl} size={22} />
                    <AvatarFlame extended={p.extended} size={12} />
                  </span>
                </div>
                <div style={{ position: 'relative', height: TOTAL_H, flex: 1 }}>
                  <HeatmapStrip bookings={profBookings} startMin={START_MIN} endHour={END_HOUR} totalH={TOTAL_H} pxPerMin={PX_PER_MIN} />
                </div>
              </div>
            )
            return (
              <div key={p.id} data-prof-col={p.id} style={{
                ...colStyle(p.id),
                display: 'flex', flexDirection: 'column',
                borderLeft: `1px solid ${colors.gray.border}`,
                overflow: 'visible',
              }}>
                {/* ── Header do profissional (clique = recolher; arrasta = reordena) ── */}
                <div
                  onPointerDown={e => onColPointerDown(e, p.id)}
                  onPointerMove={onColPointerMove}
                  onPointerUp={onColPointerUp}
                  onPointerCancel={onColPointerUp}
                  onClick={() => { if (colClickSuppressRef.current) return; onToggleCollapse(p.id) }}
                  title={`Recolher ${p.name}${p.extended ? ` · Modo Dezembro ${extendedLabel(p.extended)}` : ''} · arraste pra reordenar`}
                  style={{
                    height: HEADER_H, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    position: 'sticky', top: 0, zIndex: Z.headerSticky,
                    background: isMovingReal && hoverProfId === p.id
                      ? 'rgba(220,38,38,0.08)'
                      : 'rgba(255,255,255,0.95)',
                    backdropFilter: 'blur(20px)',
                    borderBottom: (isMovingReal && hoverProfId === p.id)
                      ? `2px solid ${colors.red.DEFAULT}`
                      : `1px solid ${colors.gray.border}`,
                    fontWeight: 600, fontSize: 13,
                    color: colors.gray['900'],
                    cursor: 'pointer',
                    transition: 'background 0.15s ease, color 0.15s ease',
                    userSelect: 'none',
                    overflow: 'hidden',
                  }}
                >
                  <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                    <ProfAvatar name={p.name} avatarUrl={p.avatarUrl} size={28} />
                    <AvatarFlame extended={p.extended} />
                  </span>
                  <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth: 80 }}>
                    {p.name}
                  </span>
                </div>
                {/* ── Body da coluna ── */}
                <div style={{
                  position:'relative',
                  zIndex: Z.gridBase, height: TOTAL_H,
                  background: isColTarget ? 'rgba(220,38,38,0.035)' : 'transparent',
                  transition:'background 0.12s ease',
                  flex: 1,
                  overflow: 'hidden',
                }}>
                {/* Slots de fundo */}
                {SLOTS.map((time, i) => {
                  const min = i * SLOT_STEP
                  const isHour = min % 60 === 0
                  const isHalf = min % 30 === 0 && !isHour
                  const isHover = isMovingReal && hoverSlot === time && hoverProfId === p.id
                  return (
                    <div
                      key={time}
                      className={`ag-slot${isHover ? ' ag-slot-hover' : ''} ${isHour ? 'ag-hour' : isHalf ? 'ag-half' : 'ag-5'}`}
                      onClick={e => {
                        if (drag) return
                        e.preventDefault()
                        setCtxMenu({ x: e.clientX, y: e.clientY, time, profId: p.id })
                      }}
                    />
                  )
                })}

                <OffHoursOverlay
                  preH={offHours.preH}
                  postTop={offHours.postTop}
                  postH={offHours.postH}
                  closed={offHours.closed}
                  totalH={TOTAL_H}
                  label={vacationLabel(p.vacation) /* @eligi:vac-fe-grid-label */}
                />
                <ExtendedRail extended={p.extended} startMin={START_MIN} endMin={END_HOUR * 60} pxPerMin={PX_PER_MIN} zIndex={Z.offHoursOverlay} compact={collapsedSet.size === 0 && professionals.length > 5} />

                {/* Bloqueios */}
                {profBlocks.map(bl => {
                  const sMin = toMinutes(bl.startTime)
                  const eMin = toMinutes(bl.endTime)
                  // @eligi:bg-grid-clip - recorta na janela visivel em vez de sumir
                  const clip = clipToWindow(sMin, eMin, START_MIN, END_HOUR * 60)
                  if (!clip) return null
                  const top    = (clip.start - START_MIN) * PX_PER_MIN
                  const height = Math.max((clip.end - clip.start) * PX_PER_MIN - 2, MIN_CARD_H_DESKTOP)
                  const lane   = blockLane(layout, bl, 3)
                  const isLunch = bl.kind === 'LUNCH'
                  return (
                    <div
                      key={bl.id}
                      role={isLunch ? undefined : 'button'} tabIndex={isLunch ? undefined : 0} /* @eligi:bg-grid-a11y */
                      aria-label={isLunch ? undefined : `Editar bloqueio ${bl.startTime} às ${bl.endTime}`}
                      style={{ position:'absolute', top, left: lane.left, width: lane.width, height, zIndex: Z.block, cursor:'pointer' }}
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
                  const isThisMove   = drag?.type === 'move'   && drag.bookingId === b.id
                  const isThisResize = drag?.type === 'resize' && drag.bookingId === b.id
                  const isSaving     = savingId === b.id
                  const height = isThisResize && drag.type === 'resize' ? drag.ghostHeight : baseH
                  const rh = resizeHandleInk(cardStyle, b.serviceColor, b.status === 'NO_SHOW')

                  return (
                    <div
                      key={b.id}
                      className="ag-card-hover"
                      style={{
                        position:'absolute', top, left, width, height,
                        zIndex: isThisMove && isMovingReal ? 0 : Z.booking,
                        ['--rh-base'   as string]: rh.base,
                        ['--rh-strong' as string]: rh.strong,
                        opacity: isThisMove && isMovingReal ? 0.22 : isSaving ? 0.6 : 1,
                        transition: isThisResize ? 'height 0s' : `opacity 0.2s ${EASE.smooth}`,
                      }}
                      onMouseDown={e => {
                        if ((e.target as HTMLElement).closest('.ag-rh')) return
                        onCardMouseDown(e, b, p.id, top, baseH)
                      }}
                      onClick={e => onCardClick(e, b)}
                    >
                      <BookingCard booking={b} totalHeight={height} narrow={totalCols > 1} join={joinOf(joins, b.id)} /* @eligi:card-c-grid-narrow */ />

                      {(height > 18 || isThisResize) && (
                        <div
                          className={isThisResize ? 'ag-rh on' : 'ag-rh'}
                          onPointerDown={e => onResizePointerDown(e, b, p.id, top, baseH)}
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
              </div>
            )
          })}
        </div>

        {/* Ghost flutuante durante move */}
        {isMovingReal && drag.type === 'move' && drag.ghostWidth > 0 && (
          <div style={{
            position:'fixed',
            top:    drag.ghostTop,
            left:   drag.ghostLeft,
            width:  drag.ghostWidth,
            height: drag.ghostHeight,
            zIndex: Z.ghostFixed, pointerEvents:'none',
            opacity:0.92,
            filter:'drop-shadow(0 12px 30px rgba(0,0,0,0.30))',
            transform:'scale(1.025)',
            transition:'none',
          }}>
            <BookingCard booking={drag.booking} totalHeight={drag.ghostHeight} />
            <div style={{
              position:'absolute', bottom:-22, left:0, right:0, textAlign:'center',
              fontSize:11, fontWeight:700, color: colors.red.DEFAULT,
              fontVariantNumeric:'tabular-nums',
              textShadow:'0 1px 4px rgba(255,255,255,0.95)',
            }}>
              {drag.currentTime}
            </div>
          </div>
        )}

        {colDrag && (
          <>
            <div style={{
              position:'fixed', left: colDrag.dropX - 1.5, top: colDrag.gridTop, height: colDrag.gridH,
              width: 3, background: colors.red.DEFAULT, borderRadius: 2,
              zIndex: Z.ghostFixed, pointerEvents:'none',
            }} />
            <div style={{
              position:'fixed', left: colDrag.ghostX + 12, top: colDrag.ghostY - 14,
              display:'flex', alignItems:'center', gap:6, padding:'5px 10px',
              background:'rgba(255,255,255,0.97)', border:`1px solid ${colors.gray.border}`,
              borderRadius: 8, zIndex: Z.ghostFixed, pointerEvents:'none',
              fontSize:12, fontWeight:600, color: colors.gray['900'],
            }}>
              <ProfAvatar name={colDrag.name} avatarUrl={colDrag.avatarUrl} size={20} />
              {colDrag.name}
            </div>
          </>
        )}
      </div>
    </>
  )
}
