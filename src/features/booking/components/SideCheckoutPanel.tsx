'use client'
// src/features/booking/components/SideCheckoutPanel.tsx
//
// Fase 6.3 refator: agora suporta modo 'edit' de verdade.
// - Recebe checkout.booking do store quando mode==='edit'
// - Busca detalhe via GET /bookings/:id pra preencher form
// - Save em edit faz PATCH /bookings/:id (cancela Sale OPEN linkada automaticamente)
// - Em edit, "adicionar outro serviço" é bloqueado (1 booking = 1 serviço)

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronRight, Clock, Check, Search, Plus, Trash2, Calendar, ChevronDown, User, Loader2 , Lock , TriangleAlert } from 'lucide-react'
import dayjs from 'dayjs'
import 'dayjs/locale/pt-br'
import utc      from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import api from '@/shared/lib/apiClient'
import { AgendaProfessional, AgendaBooking } from '@/features/agenda/types'
import { colors, glass, typography, radius, shadows, transitions } from '@/shared/theme'
import { useIsMobile } from '@/hooks/useIsMobile'
import { useAgendaStore, type PrefillItem } from '@/features/agenda/hooks/useAgendaStore'
import ProfAvatar from '@/features/agenda/components/shared/ProfAvatar' // @eligi:booking-profavatar
import TimeStepper from '@/features/business-hours/components/TimeStepper' // @eligi:booking-stepper-import
import { BOOKING_NOTE_MAX } from './BookingNoteCard' // @eligi:booking-note-scp-import
// @eligi:series-scp-import
import RepeatSection, { REPEAT_OFF, repeatProblem, type RepeatValue } from './RepeatSection'
import SeriesPreviewSheet, { type SeriesCreated } from './SeriesPreviewSheet'
import { photoBackground } from '@/shared/utils/clientPhoto' // @eligi:client-photo
import { vacationCovers, vacationNote } from '@/features/vacations/agenda' // @eligi:vac-fe-scp-import

dayjs.extend(utc)
dayjs.extend(timezone)
dayjs.locale('pt-br')

// ─── Modal de confirmação padrão eligi ────────────────────────────────────────
function ConfirmModal({ title, confirmLabel, onConfirm, onCancel, isMobile }: {
  title:string; confirmLabel:string; onConfirm:()=>void; onCancel:()=>void; isMobile:boolean
}) {
  const content = isMobile ? (
    <>
      <div onClick={onCancel} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.32)',backdropFilter:'blur(8px)',zIndex:10998}}/>
      <div style={{position:'fixed',bottom:0,left:0,right:0,background:'rgba(255,255,255,0.99)',borderRadius:'24px 24px 0 0',boxShadow:'0 -8px 40px rgba(0,0,0,0.15)',zIndex:10999,padding:`28px 24px max(36px,env(safe-area-inset-bottom))`,textAlign:'center',fontFamily:typography.fontFamily,animation:'cmUp 0.28s cubic-bezier(0.34,1.2,0.64,1)'}}>
        <style>{`@keyframes cmUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`}</style>
        <div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)',margin:'0 auto 24px'}}/>
        <div style={{width:48,height:48,borderRadius:14,background:'#fffbeb',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px'}}>{/* @eligi:scp-c2-confirm-icon */}
          <TriangleAlert size={22} color="#b45309" strokeWidth={2.2}/>
        </div>
        <h3 style={{margin:'0 0 22px',fontSize:17,fontWeight:700,color:'#0f0f14',lineHeight:1.3,whiteSpace:'pre-line'}}>{title}</h3>
        <button onClick={onConfirm} style={{width:'100%',minHeight:52,marginBottom:10,background:'#111114',color:'#fff',border:'none',borderRadius:14,fontWeight:600,fontSize:16,cursor:'pointer',fontFamily:typography.fontFamily}}>{confirmLabel}</button>
        <button onClick={onCancel} style={{width:'100%',minHeight:48,background:'#fff',border:'1px solid rgba(17,17,20,.12)',borderRadius:14,fontSize:15,cursor:'pointer',color:'#111114',fontWeight:600,fontFamily:typography.fontFamily}}>Voltar</button>
      </div>
    </>
  ) : (
    <>
      <div onClick={onCancel} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.28)',backdropFilter:'blur(8px)',zIndex:10998}}/>
      <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',width:340,maxWidth:'88vw',background:'rgba(255,255,255,0.98)',borderRadius:22,boxShadow:'0 32px 72px rgba(0,0,0,0.18)',zIndex:10999,padding:'32px 24px 22px',fontFamily:typography.fontFamily,textAlign:'center',animation:'cmIn 0.22s cubic-bezier(0.34,1.56,0.64,1)'}}>
        <style>{`@keyframes cmIn{from{opacity:0;transform:translate(-50%,-50%) scale(0.93)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
        <div style={{width:48,height:48,borderRadius:14,background:'#fffbeb',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 18px'}}>{/* @eligi:scp-c2-confirm-icon */}
          <TriangleAlert size={22} color="#b45309" strokeWidth={2.2}/>
        </div>
        <h3 style={{margin:'0 0 24px',fontSize:18,fontWeight:700,color:'#0f0f14',lineHeight:1.3,letterSpacing:'-0.02em',whiteSpace:'pre-line'}}>{title}</h3>
        <button onClick={onConfirm} style={{width:'100%',minHeight:50,marginBottom:10,background:'#111114',color:'#fff',border:'none',borderRadius:14,fontWeight:600,fontSize:15,cursor:'pointer',fontFamily:typography.fontFamily}}>{confirmLabel}</button>
        <button onClick={onCancel} style={{width:'100%',minHeight:46,background:'#fff',border:'1px solid rgba(17,17,20,.12)',borderRadius:14,fontSize:15,cursor:'pointer',color:'#111114',fontWeight:600,fontFamily:typography.fontFamily}}>Voltar</button>
      </div>
    </>
  )
  if (typeof document==='undefined') return null
  return createPortal(content, document.body)
}

// ─── Types ────────────────────────────────────────────────────────────────────
type Service = { id: string; name: string; duration: number; price?: number; color?: string | null } // @eligi:scp-c-svc-color
type Client  = { id: string; name: string; phone: string; avatarUrl?: string | null }
function waLink(p: string) {
  let d = p.replace(/\D/g, '')
  if (d.length <= 11) d = `55${d}` // nacional (DDD+numero) -> adiciona DDI Brasil
  return `https://wa.me/${d}`
}

interface ServiceItem {
  service:   Service
  startTime: string
  endTime:   string
  profId:    string
  mode?:     'after' | 'parallel'   // só relevante para idx >= 1 (1º item não tem âncora)
  bookingId?: string                // se presente, é um item EXISTENTE do grupo (não novo)
}

interface Props {
  open:            boolean
  mode:            'create' | 'edit'
  time:            string | null
  professionalId:  string | null
  professionals:   AgendaProfessional[]
  selectedDate:    Date
  existingBooking?: AgendaBooking | null   // ← novo: passado pelo AgendaBoard em modo edit
  prefillClient?:   { id: string; name: string; phone: string } | null  // ← adicionar serviço: cliente herdado
  addToGroupRefId?: string | null   // ← adicionar serviço: booking de referência do grupo
  prefillItems?:    PrefillItem[] | null   // ← serviços CONFIRMED já no grupo (editáveis)
  onClose:         () => void
  onDateChange?:   (date: Date) => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function addMinutes(time: string, min: number): string {
  const [h, m] = time.split(':').map(Number)
  const total  = h * 60 + m + min
  return `${String(Math.floor(total/60)).padStart(2,'0')}:${String(total%60).padStart(2,'00')}`
}
function fmtPhone(p: string) {
  const d = p.replace(/\D/g,'')
  if (d.length === 11) return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`
  return p
}
function getInitials(name: string) {
  return name.split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase()
}

// ─── Helpers de cadeia (Frente 2: paralelo/sequencial) ─────────────────────────
function toMin(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

// Re-deriva startTime/endTime a partir de `fromIdx`.
// Itens [0..fromIdx) ficam intactos (valores manuais preservados);
// itens [fromIdx..] têm o start derivado da cadeia conforme o `mode`:
//   'parallel' → mesmo início do item anterior · 'after' → começa no fim do anterior.
// O 1º item (idx 0) nunca é derivado: mantém o start, só recalcula o fim.
function recomputeFrom(items: ServiceItem[], fromIdx: number): ServiceItem[] {
  const out: ServiceItem[] = items.slice(0, Math.max(0, fromIdx)).map(x => ({ ...x }))
  for (let i = Math.max(0, fromIdx); i < items.length; i++) {
    const it = items[i]
    if (i === 0) {
      const endTime = it.service ? addMinutes(it.startTime, it.service.duration) : it.endTime
      out.push({ ...it, endTime })
      continue
    }
    const prev      = out[i - 1]
    // @eligi:chain-after-all — "apos anterior" = depois de TUDO que veio antes.
    // O cliente e um so: se o item de cima esta em paralelo e termina antes
    // de outro, o proximo servico ainda tem que esperar o mais longo.
    const lastEnd   = out.reduce(
      (m, x) => { const e = x.endTime || x.startTime; return toMin(e) > toMin(m) ? e : m },
      prev.endTime || prev.startTime,
    )
    const startTime = it.mode === 'parallel' ? prev.startTime : lastEnd
    const endTime   = it.service ? addMinutes(startTime, it.service.duration) : startTime
    out.push({ ...it, startTime, endTime })
  }
  return out
}

/** Retorna profissionais disponíveis para um serviço.
 *  Se o serviço não tem restrição (mapa vazio), retorna todos. */
function getAvailableProfs(
  professionals: AgendaProfessional[],
  serviceId: string | undefined,
  profMap: Record<string, string[]>,
): AgendaProfessional[] {
  if (!serviceId) return professionals
  const allowed = profMap[serviceId]
  if (!allowed || allowed.length === 0) return professionals
  return professionals.filter(p => allowed.includes(p.id))
}

// Escolhe o 1º profissional que NÃO está ocupado por outro item do painel
// no intervalo [start, end). Usado ao virar um item para 'parallel'.
// Fallback: null (mantém o prof atual) quando todos estão ocupados.
function pickFreeProf(
  items: ServiceItem[], idx: number, start: string, end: string,
  professionals: AgendaProfessional[],
): string | null {
  const s = toMin(start)
  const e = toMin(end || start)
  const used = new Set<string>()
  items.forEach((it, i) => {
    if (i === idx || !it.profId) return
    const is = toMin(it.startTime)
    const ie = toMin(it.endTime || it.startTime)
    if (is < e && ie > s) used.add(it.profId)
  })
  return professionals.find(p => !used.has(p.id))?.id ?? null
}


// ─── DatePickerModal ──────────────────────────────────────────────────────────
function DatePickerModal({ date, onSelect, onClose, isMobile }: {
  date: dayjs.Dayjs; onSelect:(d:dayjs.Dayjs)=>void; onClose:()=>void; isMobile:boolean
}) {
  const today = dayjs()
  const [view, setView] = useState(date.startOf('month'))
  const DAYS_H = ['SEG','TER','QUA','QUI','SEX','SÁB','DOM']
  const MONTHS = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

  function buildGrid(month: dayjs.Dayjs) {
    const first  = month.startOf('month')
    const offset = (first.day() + 6) % 7
    const cells: (dayjs.Dayjs|null)[] = []
    for (let i=0;i<offset;i++) cells.push(null)
    for (let d=1;d<=month.daysInMonth();d++) cells.push(month.date(d))
    while (cells.length%7!==0) cells.push(null)
    return cells
  }
  const grid = buildGrid(view)

  const content = (
    <>
      <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.22)',backdropFilter:'blur(6px)',zIndex:10998}}/>
      <div style={isMobile ? {position:'fixed',bottom:0,left:0,right:0,background:'rgba(255,255,255,0.99)',borderRadius:'24px 24px 0 0',boxShadow:'0 -8px 40px rgba(0,0,0,0.15)',zIndex:10999,fontFamily:typography.fontFamily,animation:'dpUp 0.28s cubic-bezier(0.34,1.2,0.64,1)',paddingBottom:'max(20px,env(safe-area-inset-bottom))'} : {position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',width:320,background:'rgba(255,255,255,0.99)',borderRadius:radius['2xl'],boxShadow:shadows.lg,zIndex:10999,fontFamily:typography.fontFamily,animation:'dpIn 0.22s cubic-bezier(0.34,1.56,0.64,1)',overflow:'hidden'}}>
        <style>{`@keyframes dpIn{from{opacity:0;transform:translate(-50%,-50%) scale(0.93)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}@keyframes dpUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`}</style>
        {isMobile && <div style={{display:'flex',justifyContent:'center',padding:'12px 0 4px'}}><div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)'}}/></div>}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'14px 20px 10px'}}>
          <button onClick={()=>setView(v=>v.subtract(1,'month'))} aria-label="Mês anterior" style={{width:44,height:44,borderRadius:12,border:`1px solid ${colors.gray.borderMd}`,background:'transparent',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <ChevronRight size={16} color={colors.gray[700]} style={{transform:'rotate(180deg)'}} strokeWidth={2.5}/>
          </button>
          <span style={{fontSize:16,fontWeight:700,color:colors.gray[900]}}>{MONTHS[view.month()]} {view.year()}</span>
          <button onClick={()=>setView(v=>v.add(1,'month'))} aria-label="Próximo mês" style={{width:44,height:44,borderRadius:12,border:`1px solid ${colors.gray.borderMd}`,background:'transparent',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <ChevronRight size={16} color={colors.gray[700]} strokeWidth={2.5}/>
          </button>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',padding:'0 16px 4px'}}>
          {DAYS_H.map(d=><div key={d} style={{textAlign:'center',fontSize:10,fontWeight:700,color:colors.gray.dimText,letterSpacing:'.06em',padding:'4px 0'}}>{d}</div>)}
        </div>
        <div style={{padding:'0 16px 16px'}}>
          {Array.from({length:grid.length/7},(_,row)=>(
            <div key={row} style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2,marginBottom:2}}>
              {grid.slice(row*7,row*7+7).map((day,ci)=>{
                if (!day) return <div key={ci}/>
                const isSel    = day.isSame(date,'day')
                const isTodayD = day.isSame(today,'day')
                const isOther  = day.month()!==view.month()
                return (
                  <button key={ci} onClick={()=>{onSelect(day);onClose()}} style={{height:40,borderRadius:12,border:'none',background:isSel?'#111114':'transparent',color:isSel?'#fff':isOther?'rgba(0,0,0,0.25)':'#111114',fontWeight:isSel||isTodayD?700:500,fontSize:14,cursor:'pointer',position:'relative',boxShadow:isTodayD&&!isSel?'inset 0 0 0 1.5px #111114':'none',fontVariantNumeric:'tabular-nums'}}>{/* @eligi:scp-c2-date-sel — selecionado grafite, hoje com anel */}
                    {day.date()}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </>
  )
  if (typeof document==='undefined') return null
  return createPortal(content, document.body)
}

// ─── ServiceSheet ─────────────────────────────────────────────────────────────
function ServiceSheet({ services, selected, loading, onSelect, onClose }: {
  services:Service[]; selected:Service|null; loading:boolean
  onSelect:(s:Service)=>void; onClose:()=>void
}) {
  const isMobile = useIsMobile()
  const [q, setQ] = useState('')
  const filtered = services.filter(s => s.name.toLowerCase().includes(q.toLowerCase()))

  const style = isMobile ? {
    position:'fixed' as const, left:0, right:0, bottom:0, height:'88dvh',
    background:glass.surface.modal.background, backdropFilter:glass.surface.modal.backdropFilter,
    WebkitBackdropFilter:glass.surface.modal.backdropFilter,
    borderRadius:`${radius['2xl']}px ${radius['2xl']}px 0 0`,
    boxShadow:'0 -8px 40px rgba(0,0,0,0.15)', zIndex:10999,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetUp 0.28s cubic-bezier(0.34,1.2,0.64,1)',
  } : {
    position:'fixed' as const, top:0, right:0, bottom:0, width:360,
    background:glass.surface.modal.background, backdropFilter:glass.surface.modal.backdropFilter,
    WebkitBackdropFilter:glass.surface.modal.backdropFilter,
    borderLeft:`1px solid ${colors.gray.borderMd}`,
    boxShadow:`-8px 0 32px rgba(0,0,0,0.12)`, zIndex:10999,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetIn 0.2s cubic-bezier(0.25,0.46,0.45,0.94)',
  }

  return createPortal(
    <>
      <div onClick={onClose} style={{position:'fixed',inset:0,zIndex:10998,background:colors.background.overlay}}/>
      <div style={style}>
        <style>{`@keyframes sheetIn{from{transform:translateX(100%)}to{transform:translateX(0)}}@keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`}</style>
        {isMobile && <div style={{display:'flex',justifyContent:'center',padding:'12px 0 4px',flexShrink:0}}><div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)'}}/></div>}
        <div style={{padding:'14px 20px',borderBottom:`1px solid ${colors.gray.border}`,display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0}}>
          <h3 style={{margin:0,fontSize:16,fontWeight:700,color:colors.gray[900]}}>Selecione o serviço</h3>
          <button onClick={onClose} aria-label="Fechar" style={{width:44,height:44,borderRadius:12,border:'none',background:'#f0f0f3',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <X size={18} color="#111114"/>
          </button>
        </div>
        <div style={{padding:'10px 16px',borderBottom:`1px solid ${colors.gray.border}`,flexShrink:0}}>
          <div style={{display:'flex',alignItems:'center',gap:8,padding:'8px 12px',borderRadius:10,background:colors.background.page,border:`1px solid ${colors.gray.borderMd}`}}>
            <Search size={14} color={colors.gray.dimText}/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar serviço..." style={{flex:1,minHeight:28,border:'none',outline:'none',fontSize:16,background:'transparent',color:colors.gray[900],fontFamily:typography.fontFamily}}/>
          </div>
        </div>
        <div style={{flex:1,overflowY:'auto'}}>
          {loading ? <div style={{padding:32,textAlign:'center',color:colors.gray.dimText}}>Carregando...</div>
          : filtered.length===0 ? <div style={{padding:32,textAlign:'center',color:colors.gray.dimText}}>Nenhum serviço encontrado</div>
          : filtered.map(s=>(
            <button key={s.id} onClick={()=>{onSelect(s);onClose()}} style={{width:'100%',display:'flex',alignItems:'center',gap:12,padding:'14px 20px',border:'none',borderBottom:`1px solid ${colors.gray.border}`,background:selected?.id===s.id?'#f0f0f3':'transparent',cursor:'pointer',textAlign:'left',transition:`background ${transitions.fast}`}}
              onMouseEnter={e=>(e.currentTarget.style.background=selected?.id===s.id?'#f0f0f3':colors.gray.hover)}
              onMouseLeave={e=>(e.currentTarget.style.background=selected?.id===s.id?'#f0f0f3':'transparent')}
            >
              <span aria-hidden style={{width:4,alignSelf:'stretch',minHeight:32,borderRadius:2,flexShrink:0,background:s.color ?? 'rgba(17,17,20,.12)'}}/>{/* @eligi:scp-c2-svc-bar */}
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:16,fontWeight:600,color:'#111114'}}>{s.name}</div>
                <div style={{fontSize:13,color:'#4b4b52',marginTop:2,display:'flex',alignItems:'center',gap:4}}>
                  <Clock size={11} strokeWidth={2} color={colors.gray.dimText}/>{s.duration}min
                  {s.price!=null&&<span style={{marginLeft:4}}>· R$ {s.price.toFixed(2).replace('.',',')}</span>}
                </div>
              </div>
              {selected?.id===s.id ? <Check size={18} color="#111114" strokeWidth={2.5}/> : <div style={{width:18,height:18,borderRadius:radius.full,border:`1.5px solid ${colors.gray.borderMd}`,flexShrink:0}}/>}
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body
  )
}

// ─── ClientSearchSheet ────────────────────────────────────────────────────────
// ─── ClientSearchSheet ────────────────────────────────────────────────────────
// @eligi:client-sheet-v2
//
// A lista antiga mostrava avatar cinza igual para todos, nome como veio do
// banco ("amanda santana") e o telefone em E.164 cru. O botao de cadastrar
// ficava no topo, empurrando o primeiro cliente para baixo em toda abertura.
//
// Agora: cor estavel por nome, nome capitalizado na exibicao, telefone pelo
// fmtPhone que ja existia neste arquivo, contagem de visitas (a API sempre
// mandou totalBookings e ninguem lia), indice A-Z e o cadastro no rodape.

/** Client + o contador que GET /clients ja devolve. Tipar aqui evita mexer
 *  no tipo compartilhado por outras cinco telas. */
type ClientRow = Client & { totalBookings?: number }

const AVATAR_HUES = [
  ['#0ea5e9', '#0369a1'], ['#f59e0b', '#b45309'], ['#8b5cf6', '#6d28d9'],
  ['#10b981', '#047857'], ['#ef4444', '#b91c1c'], ['#ec4899', '#be185d'],
  ['#6366f1', '#4338ca'], ['#14b8a6', '#0f766e'],
] as const

/** Hash simples e estavel: o mesmo cliente tem sempre a mesma cor. */
function hueFor(name: string): readonly [string, string] {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0
  return AVATAR_HUES[Math.abs(h) % AVATAR_HUES.length]
}

/** Corrige a caixa so na exibicao. O banco continua com o dado como veio. */
function titleCase(name: string): string {
  return name.trim().split(/\s+/)
    .map(w => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
}

/** Marca o trecho buscado sem usar dangerouslySetInnerHTML. */
function highlight(text: string, term: string) {
  const q = term.trim()
  if (!q) return text
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark style={{background:'#fef3c7',color:'inherit',borderRadius:3,padding:'0 1px'}}>
        {text.slice(i, i + q.length)}
      </mark>
      {text.slice(i + q.length)}
    </>
  )
}

function ClientSearchSheet({ selected, onSelect, onClose, onCreateNew }: {
  selected:Client|null; onSelect:(c:Client|null)=>void; onClose:()=>void; onCreateNew:(prefillName?:string)=>void
}) {
  const [query,   setQuery]   = useState('')
  const [clients, setClients] = useState<ClientRow[]>([])
  const [loading, setLoading] = useState(false)
  // @eligi:client-search-error — falha da API nao pode parecer "Nenhum cliente ainda"
  const [failed,  setFailed]  = useState(false)
  const [retry,   setRetry]   = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef  = useRef<HTMLDivElement>(null)
  const isMobile = useIsMobile()

  useEffect(() => { setTimeout(()=>inputRef.current?.focus(),100) }, [])

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        setLoading(true)
        const res  = await api.get('/clients',{params:{search:query||undefined,limit:60}})
        const data = res.data?.data??res.data
        setClients(data.clients??[])
        setFailed(false)
      } catch (err) { setClients([]); setFailed(true); console.error('[ClientSearch] GET /clients falhou:', err) }
      finally  { setLoading(false) }
    }, 300)
    return () => clearTimeout(t)
  }, [query, retry])

  const style = isMobile ? {
    position:'fixed' as const, left:0, right:0, bottom:0, height:'92dvh',
    background:glass.surface.modal.background, backdropFilter:glass.surface.modal.backdropFilter,
    WebkitBackdropFilter:glass.surface.modal.backdropFilter,
    borderRadius:`${radius['2xl']}px ${radius['2xl']}px 0 0`,
    boxShadow:'0 -8px 40px rgba(0,0,0,0.15)', zIndex:10999,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetUp 0.28s cubic-bezier(0.34,1.2,0.64,1)',
  } : {
    position:'fixed' as const, top:0, right:0, bottom:0, width:460,
    background:glass.surface.modal.background, backdropFilter:glass.surface.modal.backdropFilter,
    WebkitBackdropFilter:glass.surface.modal.backdropFilter,
    borderLeft:`1px solid ${colors.gray.borderMd}`,
    boxShadow:`-8px 0 32px rgba(0,0,0,0.12)`, zIndex:10999,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetIn 0.2s cubic-bezier(0.25,0.46,0.45,0.94)',
  }

  const grouped = clients.reduce((acc, c) => {
    const letter = titleCase(c.name)[0]?.toUpperCase() ?? '#'
    if (!acc[letter]) acc[letter] = []
    acc[letter].push(c)
    return acc
  }, {} as Record<string,ClientRow[]>)

  const letters = Object.keys(grouped).sort()
  const term    = query.trim()

  const jumpTo = (letter: string) => {
    listRef.current?.querySelector(`[data-letter="${letter}"]`)
      ?.scrollIntoView({ behavior:'smooth', block:'start' })
  }

  return createPortal(
    <>
      <div onClick={onClose} style={{position:'fixed',inset:0,zIndex:10998,background:colors.background.overlay}}/>
      <div style={style}>
        <style>{`
          @keyframes sheetIn{from{transform:translateX(100%)}to{transform:translateX(0)}}
          @keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
          .cs-row{width:100%;display:flex;align-items:center;gap:13px;padding:11px 18px;min-height:70px;
            border:none;border-bottom:1px solid ${colors.gray.border};background:transparent;cursor:pointer;
            text-align:left;font-family:${typography.fontFamily};transition:background ${transitions.fast}}
          .cs-row:hover{background:${colors.gray.hover}}
          .cs-row.sel,.cs-row.sel:hover{background:#f0f0f3}
          .cs-sec{position:sticky;top:0;z-index:2;padding:8px 18px;font-size:12.5px;font-weight:700;
            letter-spacing:.09em;color:${colors.gray.dimText};background:${colors.background.page};
            border-bottom:1px solid ${colors.gray.border}}
          .cs-az{position:absolute;right:2px;top:0;bottom:0;display:flex;flex-direction:column;
            justify-content:center;gap:1px;padding:6px 2px;z-index:3}
          .cs-az button{border:none;background:transparent;font-family:${typography.fontFamily};
            font-size:10.5px;font-weight:700;color:${colors.gray.dimText};cursor:pointer;
            line-height:1.25;padding:0 4px}
          .cs-az button:hover{color:#111114}
        `}</style>
        {isMobile && <div style={{display:'flex',justifyContent:'center',padding:'12px 0 4px',flexShrink:0}}><div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)'}}/></div>}

        <div style={{padding:'14px 18px 12px',flexShrink:0,display:'flex',alignItems:'center',gap:12}}>
          <button onClick={onClose} aria-label="Voltar" style={{width:40,height:40,borderRadius:13,border:`1px solid ${colors.gray.borderMd}`,background:'transparent',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <ChevronRight size={19} color={colors.gray[700]} style={{transform:'rotate(180deg)'}} strokeWidth={2.2}/>
          </button>
          <h3 style={{margin:0,fontSize:21,fontWeight:700,letterSpacing:'-0.03em',color:colors.gray[900]}}>Clientes</h3>
        </div>

        <div style={{padding:'0 18px 12px',flexShrink:0}}>
          <div style={{display:'flex',alignItems:'center',gap:11,padding:'0 15px',minHeight:54,borderRadius:16,border:`1px solid ${colors.gray.borderMd}`,background:colors.background.page}}>
            <Search size={19} color={colors.gray.dimText}/>
            <input ref={inputRef} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou telefone" style={{flex:1,minWidth:0,border:'none',outline:'none',fontSize:16,background:'transparent',color:colors.gray[900],fontFamily:typography.fontFamily}}/>
            {query && (
              <button onClick={()=>{setQuery('');inputRef.current?.focus()}} aria-label="Limpar busca" style={{border:'none',background:'transparent',cursor:'pointer',padding:6,margin:'0 -6px 0 0',display:'flex'}}>
                <X size={17} color={colors.gray.dimText}/>
              </button>
            )}
          </div>
        </div>

        <div ref={listRef} style={{flex:1,overflowY:'auto',position:'relative'}}>
          {loading ? (
            <div style={{padding:32,textAlign:'center',color:colors.gray.dimText,fontSize:14.5}}>Buscando...</div>
          ) : failed ? (
            <div role="alert" style={{padding:'44px 24px',textAlign:'center'}}>
              <div style={{fontSize:18,fontWeight:700,letterSpacing:'-0.02em',color:colors.gray[900],marginBottom:6}}>
                Não foi possível carregar os clientes
              </div>
              <p style={{margin:'0 0 20px',fontSize:14.5,color:colors.gray.dimText,lineHeight:1.55}}>
                Confira a internet e tente de novo.
              </p>
              <button onClick={()=>setRetry(n=>n+1)} style={{minHeight:48,padding:'0 22px',borderRadius:14,border:'none',background:'#111114',color:'#fff',fontSize:15,fontWeight:700,cursor:'pointer',fontFamily:typography.fontFamily}}>
                Tentar de novo
              </button>
            </div>
          ) : clients.length===0 ? (
            <div style={{padding:'44px 24px',textAlign:'center'}}>
              <Search size={36} color={colors.gray.borderMd} strokeWidth={1.5} style={{margin:'0 auto 14px'}}/>
              <div style={{fontSize:18,fontWeight:700,letterSpacing:'-0.02em',color:colors.gray[900],marginBottom:6}}>
                {term ? `Nenhum cliente com "${term}"` : 'Nenhum cliente ainda'}
              </div>
              <p style={{margin:'0 0 20px',fontSize:14.5,color:colors.gray.dimText,lineHeight:1.55}}>
                {term ? 'Confira a grafia ou cadastre agora mesmo.' : 'Cadastre o primeiro para agendar mais rapido depois.'}
              </p>
            </div>
          ) : (
            <>
              {term && (
                <div className="cs-sec">
                  {clients.length} {clients.length===1?'resultado':'resultados'} para &ldquo;{term}&rdquo;
                </div>
              )}
              {letters.map(letter=>(
                <div key={letter}>
                  {!term && <div className="cs-sec" data-letter={letter}>{letter}</div>}
                  {grouped[letter].map(c=>{
                    const isSel = selected?.id===c.id
                    const [c1,c2] = hueFor(c.name)
                    const visits  = c.totalBookings ?? 0
                    return (
                      <button key={c.id} onClick={()=>{onSelect(c);onClose()}} className={`cs-row${isSel?' sel':''}`}>
                        <span style={{width:46,height:46,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,fontWeight:700,letterSpacing:'-0.02em',color:'#fff',background:photoBackground(c.avatarUrl) ?? `linear-gradient(135deg,${c1},${c2})`,boxShadow:'0 2px 8px rgba(0,0,0,0.10)'}}>
                          {photoBackground(c.avatarUrl) ? null : getInitials(c.name)}
                        </span>
                        <span style={{flex:1,minWidth:0}}>
                          <span style={{display:'block',fontSize:16.5,fontWeight:700,letterSpacing:'-0.015em',color:colors.gray[900],whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
                            {highlight(titleCase(c.name), term)}
                          </span>
                          {c.phone && (
                            <span style={{display:'block',fontSize:13.5,color:colors.gray.dimText,marginTop:2,fontVariantNumeric:'tabular-nums'}}>
                              {fmtPhone(c.phone)}
                            </span>
                          )}
                        </span>
                        {visits > 0 ? (
                          <span style={{flexShrink:0,fontSize:12.5,color:colors.gray.dimText,fontWeight:600,whiteSpace:'nowrap'}}>
                            {visits} {visits===1?'visita':'visitas'}
                          </span>
                        ) : (
                          <span style={{flexShrink:0,fontSize:11.5,fontWeight:700,letterSpacing:'.03em',textTransform:'uppercase',borderRadius:7,padding:'4px 8px',background:'rgba(16,185,129,0.10)',color:'#0f6e56'}}>
                            novo
                          </span>
                        )}
                        {isSel&&<Check size={18} color="#111114" strokeWidth={2.5}/>}
                      </button>
                    )
                  })}
                </div>
              ))}
              {!term && letters.length > 3 && (
                <div className="cs-az">
                  {letters.map(l=>(
                    <button key={l} onClick={()=>jumpTo(l)}>{l}</button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div style={{flexShrink:0,borderTop:`1px solid ${colors.gray.border}`,padding:'12px 18px',paddingBottom:isMobile?'max(12px,env(safe-area-inset-bottom))':12}}>
          <button onClick={()=>{onClose();onCreateNew(term)}} style={{width:'100%',minHeight:54,borderRadius:16,border:'1.5px dashed rgba(17,17,20,.2)',background:'transparent',color:'#111114',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:9,fontSize:16,fontWeight:600,letterSpacing:'-0.015em',fontFamily:typography.fontFamily}}>
            <Plus size={19} strokeWidth={2.2}/>
            {term ? `Cadastrar "${titleCase(term)}"` : 'Cadastrar novo cliente'}
          </button>
        </div>
      </div>
    </>,
    document.body
  )
}

// ─── CreateClientSheet ────────────────────────────────────────────────────────
// ─── CreateClientSheet ────────────────────────────────────────────────────────
// @eligi:create-client-v2
//
// O que mudou:
//   - o nome nasce preenchido com o que foi digitado na busca. Antes o botao
//     dizia Cadastrar "Anderson" e o modal abria vazio.
//   - os erros do back deixam de virar "tente novamente". Ele manda
//     DUPLICATE_PHONE, INVALID_PHONE e INVALID_CPF, e o caso mais comum e o
//     cliente ja existir -- tentar de novo nunca ia resolver.
//   - inputs com 16px: abaixo disso o Safari no iOS da zoom ao focar.
//   - telefone com mascara enquanto digita.
//
// O aviso de "sem telefone" foi mantido como estava: e uma decisao de produto
// boa, so ganhou tipografia maior.

/** (11) 99999-9999 conforme digita. Trunca em 11 digitos. */
function maskPhoneBR(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2)  return d
  if (d.length <= 6)  return `(${d.slice(0,2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`
}

/** Traduz o erro do back. Le o code; cai no texto quando o handler global
 *  nao propaga o code. Nunca devolve "tente novamente" as cegas. */
function mapCreateClientError(err: unknown): string {
  const r = (err as { response?: { data?: { code?: string; error?: string; message?: string } } })?.response?.data
  const code = r?.code
  const text = (r?.error ?? r?.message ?? '').toLowerCase()

  if (code === 'DUPLICATE_PHONE' || text.includes('telefone')) {
    if (code === 'INVALID_PHONE' || text.includes('invalid')) return 'Telefone invalido. Confira o numero.'
    return 'Ja existe um cliente com esse telefone. Volte e busque por ele.'
  }
  if (code === 'INVALID_PHONE') return 'Telefone invalido. Confira o numero.'
  if (code === 'INVALID_CPF')   return 'CPF invalido.'
  return 'Nao foi possivel criar o cliente. Tente novamente.'
}

function CreateClientSheet({ onCreated, onClose, prefillName = '' }: {
  onCreated:(c:Client)=>void; onClose:()=>void; prefillName?:string
}) {
  const isMobile = useIsMobile()
  const [name,  setName]  = useState(prefillName)
  const [phone, setPhone] = useState('')
  const [saving,setSaving]= useState<'idle'|'saving'>('idle')
  const [error, setError] = useState<string|null>(null)
  const [showNoPhoneWarn, setShowNoPhoneWarn] = useState(false)
  const nameRef  = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)

  // Nome ja veio da busca: o cursor pertence ao campo que falta preencher.
  useEffect(() => {
    const alvo = prefillName.trim() ? phoneRef : nameRef
    const t = setTimeout(()=>alvo.current?.focus(), 120)
    return () => clearTimeout(t)
  }, [prefillName])

  async function doCreate() {
    if (!name.trim()) return
    try {
      setShowNoPhoneWarn(false)
      setSaving('saving')
      setError(null)
      const trimmedPhone = phone.replace(/\D/g,'')
      const res = await api.post('/clients', {
        name:  name.trim(),
        phone: trimmedPhone || undefined,   // vazio -> undefined; back grava null
      })
      const c = res.data?.data ?? res.data
      onCreated({ id: c.id, name: c.name, phone: c.phone ?? '' })
    } catch (err) {
      setError(mapCreateClientError(err))
      setSaving('idle')
    }
  }

  function handleSave() {
    if (!name.trim()) return
    // Sem telefone -> avisa antes (perder notificacao / contato / no-show).
    if (!phone.trim()) { setShowNoPhoneWarn(true); return }
    doCreate()
  }

  const field: React.CSSProperties = {
    width:'100%', minHeight:54, padding:'0 15px', borderRadius:15,
    border:`1px solid ${colors.gray.borderMd}`,
    fontSize:16,           // 16px e o minimo que impede o zoom automatico do iOS
    outline:'none', fontFamily:typography.fontFamily, boxSizing:'border-box',
    color:colors.gray[900], background:'#fff',
  }
  const label: React.CSSProperties = {
    fontSize:13, fontWeight:700, color:colors.gray.dimText,
    textTransform:'uppercase', letterSpacing:'.05em', marginBottom:8,
  }

  const style = isMobile ? {
    position:'fixed' as const, left:0, right:0, bottom:0, maxHeight:'80dvh',
    background:'rgba(255,255,255,0.99)', borderRadius:`${radius['2xl']}px ${radius['2xl']}px 0 0`,
    boxShadow:'0 -8px 40px rgba(0,0,0,0.15)', zIndex:11000,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetUp 0.28s cubic-bezier(0.34,1.2,0.64,1)',
    paddingBottom:'max(20px,env(safe-area-inset-bottom))',
  } : {
    position:'fixed' as const, top:'50%', left:'50%', transform:'translate(-50%,-50%)',
    width:420, maxWidth:'92vw', background:'rgba(255,255,255,0.99)', borderRadius:radius['2xl'],
    boxShadow:shadows.lg, zIndex:11000, fontFamily:typography.fontFamily,
    animation:'cmIn 0.22s cubic-bezier(0.34,1.56,0.64,1)', overflow:'hidden',
  }

  return createPortal(
    <>
      {showNoPhoneWarn && (
        <>
          <div onClick={()=>setShowNoPhoneWarn(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.35)',backdropFilter:'blur(8px)',zIndex:11001}}/>
          <div style={{position:'fixed',top:'50%',left:'50%',transform:'translate(-50%,-50%)',width:400,maxWidth:'90vw',background:'#fff',borderRadius:22,boxShadow:'0 32px 72px rgba(0,0,0,0.22)',zIndex:11002,padding:'28px 26px 22px',fontFamily:typography.fontFamily,animation:'cmIn 0.22s cubic-bezier(0.34,1.56,0.64,1)'}}>
            <h3 style={{margin:'0 0 8px',fontSize:20,fontWeight:800,color:'#0f0f14',letterSpacing:'-0.03em'}}>Cadastrar sem telefone?</h3>
            <p style={{margin:'0 0 16px',fontSize:14.5,color:colors.gray.dimText,lineHeight:1.5}}>O número é o que liga o cliente ao atendimento:</p>
            <ul style={{margin:'0 0 24px',padding:0,listStyle:'none',display:'flex',flexDirection:'column',gap:11}}>
              {['Ele recebe a confirmação do agendamento','Você consegue falar com ele depois','Reduz falta sem aviso, que custa a cadeira vazia'].map((t,i)=>(
                <li key={i} style={{display:'flex',gap:10,alignItems:'flex-start',fontSize:14.5,color:colors.gray[700],lineHeight:1.45}}>
                  <span style={{color:'#111114',fontWeight:800,flexShrink:0,marginTop:1}}>&bull;</span>{t}
                </li>
              ))}
            </ul>
            <button onClick={()=>{setShowNoPhoneWarn(false);setTimeout(()=>phoneRef.current?.focus(),60)}} style={{width:'100%',minHeight:52,marginBottom:10,background:'#111114',color:'#fff',border:'none',borderRadius:14,fontWeight:600,fontSize:16,cursor:'pointer',fontFamily:typography.fontFamily}}>Adicionar telefone</button>
            <button onClick={doCreate} style={{width:'100%',minHeight:50,background:'transparent',border:`1px solid ${colors.gray.borderMd}`,borderRadius:15,fontSize:15.5,cursor:'pointer',color:colors.gray.dimText,fontWeight:600,fontFamily:typography.fontFamily}}>Cadastrar assim mesmo</button>
          </div>
        </>
      )}

      <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.25)',backdropFilter:'blur(6px)',zIndex:10999}}/>
      <div style={style}>
        <style>{`@keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}@keyframes cmIn{from{opacity:0;transform:translate(-50%,-50%) scale(0.93)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
        {isMobile&&<div style={{display:'flex',justifyContent:'center',padding:'12px 0 8px'}}><div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)'}}/></div>}

        <div style={{padding:'16px 20px 15px',borderBottom:`1px solid ${colors.gray.border}`,display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexShrink:0}}>
          <h3 style={{margin:0,fontSize:21,fontWeight:700,letterSpacing:'-0.03em',color:colors.gray[900]}}>Novo cliente</h3>
          <button onClick={onClose} aria-label="Fechar" style={{width:40,height:40,borderRadius:13,border:`1px solid ${colors.gray.borderMd}`,background:'transparent',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <X size={18} color={colors.gray.dimText}/>
          </button>
        </div>

        <div style={{padding:'18px 20px',display:'flex',flexDirection:'column',gap:16,flex:1,overflowY:'auto'}}>
          <div>
            <div style={label}>Nome</div>
            <input ref={nameRef} value={name} onChange={e=>{setName(e.target.value);setError(null)}} placeholder="Nome do cliente" style={field}/>
          </div>
          <div>
            <div style={label}>Telefone <span style={{fontWeight:500,textTransform:'none',letterSpacing:0}}>(opcional)</span></div>
            <input ref={phoneRef} value={phone} onChange={e=>{setPhone(maskPhoneBR(e.target.value));setError(null)}} placeholder="(11) 99999-9999" inputMode="numeric" style={field}/>
          </div>
          {error && (
            <div style={{display:'flex',gap:9,alignItems:'flex-start',padding:'12px 14px',borderRadius:13,background:'rgba(220,38,38,0.06)',border:`1px solid ${colors.red.border}`}}>
              <TriangleAlert size={17} color={colors.red.DEFAULT} strokeWidth={2} style={{flexShrink:0,marginTop:1}}/>
              <span style={{fontSize:14,color:colors.red.dark,lineHeight:1.45}}>{error}</span>
            </div>
          )}
        </div>

        <div style={{padding:'0 20px 16px',display:'flex',gap:10,flexShrink:0}}>
          <button onClick={onClose} style={{flex:1,minHeight:54,borderRadius:15,border:`1px solid ${colors.gray.borderMd}`,background:'transparent',fontSize:16,cursor:'pointer',color:colors.gray[700],fontWeight:700,fontFamily:typography.fontFamily}}>Cancelar</button>
          <button onClick={handleSave} disabled={!name.trim()||saving==='saving'} style={{flex:2,minHeight:52,borderRadius:14,border:'none',background:'#111114',color:'#fff',fontSize:16,cursor:!name.trim()?'not-allowed':'pointer',fontWeight:600,opacity:!name.trim()?0.4:1,fontFamily:typography.fontFamily}}>
            {saving==='saving'?'Salvando...':'Cadastrar'}
          </button>
        </div>
      </div>
    </>,
    document.body
  )
}

// ─── SideCheckoutPanel ────────────────────────────────────────────────────────
export default function SideCheckoutPanel({
  open, mode, time, professionalId, professionals, selectedDate,
  existingBooking, prefillClient, addToGroupRefId, prefillItems, onClose, onDateChange,
}: Props) {
  const isMobile = useIsMobile()
  const { setPreview, setSelectedDate } = useAgendaStore()

  const [selectedClient,setSelectedClient]= useState<Client|null>(null)
  const [services,      setServices]     = useState<Service[]>([])
  const [servicesLoad,  setServicesLoad] = useState(false)
  const [serviceProfMap, setServiceProfMap] = useState<Record<string, string[]>>({})

  // Múltiplos serviços
  const [items, setItems] = useState<ServiceItem[]>([])
  // Snapshot dos itens EXISTENTES (por bookingId) no momento da abertura,
  // pra detectar o que mudou no save (diff: PATCH só os alterados).
  // @eligi:fim-snap-tipo — endTime entra no snapshot pro diff enxergar o FIM.
  const snapshotRef = useRef<Record<string, { serviceId: string; startTime: string; endTime: string; profId: string; dateStr: string }>>({})
  // Gate de inicialização do reset: o corpo do effect de reset só roda uma vez
  // por ABERTURA. Trocar selectedDate com o painel aberto NÃO re-inicializa
  // (senão zera `items`). Re-arma quando a identidade do conteúdo muda.
  const initedRef    = useRef(false)
  const contentKeyRef = useRef<string>('')
  // Gate do fetch de detalhe (edit): busca 1x por abertura de um mesmo booking.
  // Sem isto, re-renders re-disparam o fetch e o setSelectedClient(null) apaga
  // o cliente recém-escolhido -> booking "permanece avulso" ao salvar.
  const fetchedBookingRef = useRef<string | null>(null)
  // Cliente ORIGINAL do grupo/booking (capturado no fetch). Usado pra detectar
  // troca de cliente no save do editor de grupo — cliente é do booking, não do item.
  const originalClientIdRef = useRef<string | null>(null)
  // @eligi:club-aberto-scp-state — membro no maximo de horarios do clube (so aviso)
  const [clubOpen, setClubOpen] = useState<{ open: number; limit: number; reached: boolean; serviceIds: string[]; nextAt: string | null } | null>(null)
  const clubClientId = selectedClient?.id ?? null
  useEffect(() => {
    if (!clubClientId) return
    let alive = true
    api.get('/club-subscriptions/open-limit', { params: { clientId: clubClientId } })
      .then(res => { if (alive) setClubOpen((res.data?.data ?? null) as typeof clubOpen) })
      .catch(() => { if (alive) setClubOpen(null) })
    return () => { alive = false }
  }, [clubClientId])
  const firstItem = items[0]
  const total     = items.reduce((acc, it) => acc + (it.service?.price ?? 0), 0)

  // Data
  const [date, setDate] = useState<dayjs.Dayjs>(dayjs(selectedDate))
  const [showDatePicker,setShowDatePicker] = useState(false)

  const [showSvcSheet,  setShowSvcSheet]   = useState(false)
  const [addingSvcIdx,  setAddingSvcIdx]   = useState<number>(-1)
  const [openProfIdx,   setOpenProfIdx]    = useState<number|null>(null)
  const [showClientSheet,setShowClientSheet]= useState(false)
  const [showCreateClient,setShowCreateClient]= useState(false)
  const [clientPrefill,   setClientPrefill]   = useState('')

  // Notas e mensagem (aba Informações)
  const [internalNote, setInternalNote] = useState('')

  const [saving,  setSaving]  = useState(false)
  const [success, setSuccess] = useState(false)
  const [error,   setError]   = useState<string|null>(null)
  const [pendingOverlap, setPendingOverlap] = useState(false)
  const [pendingVacation, setPendingVacation] = useState<string | null>(null) // @eligi:vac-fe-scp-state
  // @eligi:series-scp-state — Repetir (agendamento recorrente)
  const [repeat,     setRepeat]     = useState<RepeatValue>(REPEAT_OFF)
  const [showSeries, setShowSeries] = useState(false)

  // Loading do detalhe do booking (apenas em mode === 'edit')
  const [loadingBooking, setLoadingBooking] = useState(false)

  const isEdit = mode === 'edit'
  // @eligi:club-aberto-scp-flag — criar (nao editar nem somar ao grupo), cliente atual, servico do plano
  const clubOpenWarn = !isEdit && !addToGroupRefId && !!clubOpen?.reached && !!clubClientId
    && items.some(it => it.service && clubOpen!.serviceIds.includes(it.service.id))

  // ── Reset ao abrir ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) { initedRef.current = false; return }
    // Identidade do conteúdo: edição de outro booking / outro grupo = nova init,
    // mesmo sem fechar o painel (blindagem — não deve ocorrer hoje).
    const contentKey = `${mode}|${existingBooking?.id ?? ''}|${addToGroupRefId ?? ''}`
    if (contentKeyRef.current !== contentKey) {
      contentKeyRef.current = contentKey
      initedRef.current = false
    }
    // Já inicializado nesta abertura → NÃO re-roda (trocar selectedDate cai aqui).
    if (initedRef.current) return
    initedRef.current = true
    setSuccess(false); setError(null); setPendingOverlap(false)
    setInternalNote('')
    setRepeat(REPEAT_OFF); setShowSeries(false) // @eligi:series-scp-reset

    const initTime  = time ?? '09:00'
    const initProf  = professionalId ?? professionals[0]?.id ?? ''
    const initDate  = dayjs(selectedDate)

    setDate(initDate)
    setSelectedClient(prefillClient ?? null)
    setAddingSvcIdx(-1)

    if (mode === 'create') {
      if (prefillItems && prefillItems.length > 0) {
        // ── Editor de grupo: popula os serviços existentes (editáveis) ──
        const existing: ServiceItem[] = prefillItems.map(pi => ({
          service:   { id: pi.serviceId, name: pi.serviceName, duration: pi.duration, price: pi.price },
          startTime: pi.startTime,
          endTime:   pi.endTime,
          profId:    pi.profId,
          bookingId: pi.bookingId,
        }))
        setItems(existing)
        // Guarda o estado original de cada existente pra comparar no save.
        const snap: Record<string, { serviceId: string; startTime: string; endTime: string; profId: string; dateStr: string }> = {} // @eligi:fim-snap-local
        const origDateStr = dayjs(selectedDate).format('YYYY-MM-DD')
        existing.forEach(e => {
          if (e.bookingId) snap[e.bookingId] = { serviceId: e.service.id, startTime: e.startTime, endTime: e.endTime, profId: e.profId, dateStr: origDateStr } // @eligi:fim-snap-valor
        })
        snapshotRef.current = snap
        // @eligi:group-client-baseline — o cliente do grupo e o de partida. Sem
        // isto o "cliente mudou" do save era sempre verdadeiro e re-gravava
        // (PATCH) todos os servicos existentes a cada salvar.
        originalClientIdRef.current = prefillClient?.id ?? null
      } else {
        setItems([{ service: null as unknown as Service, startTime: initTime, endTime: '', profId: initProf }])
        snapshotRef.current = {}
      }
    } else {
      // mode === 'edit': aguardando fetch do detalhe (logo abaixo)
      setItems([])
    }
  }, [open, mode, time, professionalId, professionals, selectedDate, prefillClient, prefillItems, existingBooking?.id, addToGroupRefId])

  // ── Busca serviços ao abrir ───────────────────────────────────────────────
  useEffect(() => {
    if (!open) return
    setServicesLoad(true)
    api.get('/services').then(async res => {
      const data = res.data?.data ?? res.data
      const list = Array.isArray(data) ? data : data.services ?? []
      setServices(list)
      // Busca profissionais habilitados por serviço (sem bloquear UI)
      const map: Record<string, string[]> = {}
      await Promise.allSettled(
        list.map(async (svc: { id: string }) => {
          try {
            const r = await api.get(`/services/${svc.id}/professionals`)
            const profs = r.data?.data ?? r.data
            if (Array.isArray(profs) && profs.length > 0) {
              map[svc.id] = profs.map((p: { id: string }) => p.id)
            }
          } catch { /* sem restrição */ }
        })
      )
      setServiceProfMap(map)
    }).catch(()=>{}).finally(()=>setServicesLoad(false))
  }, [open])

  // ── Busca detalhe do booking (modo edit) ──────────────────────────────────
  useEffect(() => {
    if (!open || mode !== 'edit' || !existingBooking) { fetchedBookingRef.current = null; return }

    // Gate: já buscou ESTE booking nesta abertura? Não re-busca — o re-run
    // dispara setSelectedClient(null) e apaga o cliente escolhido (bug avulso).
    if (fetchedBookingRef.current === existingBooking.id) return
    fetchedBookingRef.current = existingBooking.id
    let cancelled = false

    const tLoad = setTimeout(async () => {
      if (cancelled) return
      setLoadingBooking(true)
      try {
        const res  = await api.get(`/bookings/${existingBooking.id}`)
        if (cancelled) return
        const data = res.data?.data ?? res.data

        // Popula cliente (se houver)
        if (data.client) {
          originalClientIdRef.current = data.client.id
          setSelectedClient({
            id:    data.client.id,
            name:  data.client.name,
            phone: data.client.phone ?? '',
            avatarUrl: data.client.avatarUrl ?? null,
          })
        } else if (data.clientName) {
          // Cliente "Avulso" (sem id, só nome no booking)
          originalClientIdRef.current = null
          setSelectedClient(null)
        }

        // Popula data
        const dt = dayjs(data.startAt).tz('America/Sao_Paulo')
        setDate(dt)

        // Popula item (1 serviço por booking)
        const startTime = dt.format('HH:mm')
        const endTime   = dayjs(data.endAt).tz('America/Sao_Paulo').format('HH:mm')

        setItems([{
          service: {
            id:       data.service.id,
            name:     data.service.name,
            duration: data.service.duration,
            price:    data.service.price ?? undefined,
          },
          startTime,
          endTime,
          profId: data.professional?.id ?? data.professionalId ?? '',
        }])
      } catch {
        if (!cancelled) {
          // Fallback: usa dados básicos do AgendaBooking
          setItems([{
            service: {
              id:       '',
              name:     existingBooking.serviceName,
              duration: 30,  // estimativa — será corrigida ao selecionar
            },
            startTime: existingBooking.start,
            endTime:   existingBooking.end,
            profId:    existingBooking.professionalId,
          }])
          setError('Não foi possível carregar todos os detalhes — dados básicos preenchidos.')
        }
      } finally {
        if (!cancelled) setLoadingBooking(false)
      }
    }, 0)

    return () => {
      cancelled = true
      clearTimeout(tLoad)
    }
  }, [open, mode, existingBooking])

  // Sincroniza data com agenda (só em create — em edit a data vem do booking)
  useEffect(() => {
    if (open && mode === 'create') setDate(dayjs(selectedDate))
  }, [selectedDate, open, mode])

  // ── Preview em tempo real na grade ──────────────────────────────────────────
  const dateStr2    = date.format('YYYY-MM-DD')
  const clientLabel = selectedClient?.name ?? 'Avulso'

  useEffect(() => {
    if (!open || !items.length || !items[0]?.service) {
      setPreview(null)
      return
    }
    const first      = items[0]
    const validItems = items.filter(it => it.service)
    setPreview({
      active:         true,
      date:           dateStr2,
      time:           first.startTime || '09:00',
      professionalId: first.profId,
      duration:       first.endTime ? Math.max(5, toMin(first.endTime) - toMin(first.startTime)) : (first.service?.duration ?? 30),
      serviceName:    first.service?.name,
      clientName:     clientLabel,
      allItems:       validItems.map(it => ({
        startTime:   it.startTime,
        endTime:     it.endTime,
        duration:    it.endTime ? Math.max(5, toMin(it.endTime) - toMin(it.startTime)) : (it.service?.duration ?? 30),
        serviceName: it.service?.name ?? '',
        profId:      it.profId,
        clientName:  clientLabel,
      })),
    })
  }, [open, dateStr2, items, clientLabel, setPreview])

  function handleDateSelect(d: dayjs.Dayjs) {
    setDate(d)
    // Navega a grade ao vivo em create E no editor de grupo (addToGroupRefId):
    // a grade pula pro dia novo e o ghost segue em tempo real. É seguro porque o
    // effect de reset agora é gateado por initedRef (sub-fatia 1) — trocar
    // selectedDate com o painel aberto NÃO re-inicializa `items`.
    // EDIT fica de fora: navega só no save (comportamento da Fatia 1).
    if (mode === 'create') {
      setSelectedDate(d.toDate())
      onDateChange?.(d.toDate())
    }
  }

  function handleServiceSelect(svc: Service) {
    setItems(prev => {
      const next = prev.map(x => ({ ...x }))
      let changedIdx: number

      if (addingSvcIdx === -1) {
        // Novo item: nasce sequencial ('after') e herda o prof do 1º item.
        // start/fim são derivados logo abaixo pela cadeia (recomputeFrom).
        next.push({
          service:   svc,
          startTime: next[next.length - 1]?.startTime || time || '09:00',
          endTime:   '',
          profId:    next[0]?.profId ?? professionals[0]?.id ?? '',
          mode:      'after',
        })
        changedIdx = next.length - 1
      } else {
        // Edição do serviço de um item existente: troca o serviço e deixa
        // a cadeia recalcular os tempos (a duração pode ter mudado).
        changedIdx = addingSvcIdx
        next[changedIdx] = { ...next[changedIdx], service: svc }
      }

      // @eligi:prof-follows-service — vale para item NOVO e para troca de servico.
      // Antes so a troca filtrava: o item novo herdava o profissional do 1o item
      // mesmo que ele nao fizesse o servico; a tela mostrava outro (fallback do
      // seletor) e o banco recebia o herdado.
      const _avail = getAvailableProfs(professionals, svc.id, serviceProfMap)
      if (_avail.length > 0 && !_avail.some(p => p.id === next[changedIdx].profId)) {
        next[changedIdx] = { ...next[changedIdx], profId: _avail[0].id }
      }

      return recomputeFrom(next, changedIdx)
    })
    setAddingSvcIdx(-1)
  }

  function updateItemTime(idx: number, field: 'startTime'|'endTime', val: string) {
    setItems(prev => {
      const next = prev.map(x => ({ ...x }))
      if (field === 'startTime') {
        next[idx] = { ...next[idx], startTime: val }
        if (next[idx].service) next[idx].endTime = addMinutes(val, next[idx].service.duration)
      } else {
        // FIM manual (roleta do FIM): estica/retrai a duração.
        // Garante fim > início (mín 1 slot = 5min).
        const minEnd = addMinutes(next[idx].startTime, 5)
        next[idx] = { ...next[idx], endTime: toMin(val) < toMin(minEnd) ? minEnd : val }
      }
      // Ajuste manual é "rei" para ESTE item; os itens seguintes (após idx)
      // re-snapeiam conforme seus modos.
      return recomputeFrom(next, idx + 1)
    })
  }

  function removeItem(idx: number) {
    setItems(prev => recomputeFrom(prev.filter((_,i) => i !== idx), idx))
  }

  // ── Alterna modo do item (Frente 2): sequencial ⇄ paralelo ────────────────
  function setItemMode(idx: number, mode: 'after' | 'parallel') {
    if (idx < 1) return  // 1º item não tem âncora
    setItems(prev => {
      const next = prev.map(x => ({ ...x }))
      next[idx]  = { ...next[idx], mode }
      // Re-deriva o start deste item (e cascateia para os seguintes).
      const recomputed = recomputeFrom(next, idx)
      // Ao virar paralelo, puxa o próximo profissional livre nesse horário —
      // senão o paralelo com o mesmo prof nasceria em conflito.
      if (mode === 'parallel') {
        const it   = recomputed[idx]
        const free = pickFreeProf(recomputed, idx, it.startTime, it.endTime, getAvailableProfs(professionals, it.service?.id, serviceProfMap) /* @eligi:parallel-only-able */)
        if (free) recomputed[idx] = { ...recomputed[idx], profId: free }
      }
      return recomputed
    })
  }

  // ── SAVE ──────────────────────────────────────────────────────────────────
  async function handleSave(allowOverlap = false, vacationOk = false) { // @eligi:vac-fe-scp-sig
    if (!firstItem?.service) { setError('Selecione pelo menos um serviço'); return }
    const invalidExtra = items.slice(1).find(it => !it.service)
    if (invalidExtra) { setError('Selecione o serviço de todos os itens'); return }
    // @eligi:prof-service-guard — so vale para servico COM profissionais definidos
    // (sem lista = todos fazem). Nunca deixa gravar o servico com quem nao faz.
    const semProf = items.find(it => {
      const allowed = it.service ? serviceProfMap[it.service.id] : undefined
      return !!it.profId && !!allowed && allowed.length > 0 && !allowed.includes(it.profId)
    })
    if (semProf) {
      setError(`${semProf.service.name}: escolha um profissional que faz este serviço`)
      return
    }
    // @eligi:vac-fe-scp-check — profissional de ferias no dia: o painel deixa
    // encaixar, mas so com confirmacao. Na edicao, manter o mesmo profissional
    // (o horario ja estava nas ferias) nao pergunta de novo.
    if (!vacationOk) {
      const ds = date.format('YYYY-MM-DD')
      const onVac = items
        .filter(it => !(isEdit && existingBooking && it.profId === existingBooking.professionalId))
        .map(it => professionals.find(p => p.id === it.profId))
        .find(p => vacationCovers(p?.vacation, ds))
      if (onVac) { setPendingVacation(vacationNote(onVac)); return }
    }

    try {
      setSaving(true); setError(null)
      const dateStr = date.format('YYYY-MM-DD')

      if (isEdit && existingBooking) {
        // ── MODO EDIT: PATCH /bookings/:id (1 serviço por booking) ──────────
        const it = items[0]
        const startAt = dayjs.tz(`${dateStr} ${it.startTime}`, 'America/Sao_Paulo').toISOString()
        const endAt   = it.endTime ? dayjs.tz(`${dateStr} ${it.endTime}`, 'America/Sao_Paulo').toISOString() : undefined

        await api.patch(`/bookings/${existingBooking.id}`, {
          serviceId:      it.service.id,
          professionalId: it.profId || null,
          startAt,
          endAt,
          clientId:       selectedClient?.id ?? null,        // ⭐ NEW: linka com Client cadastrado
          clientName:     selectedClient?.name ?? 'Avulso', // ⭐ NEW: mantém nome mesmo com cliente linkado (pode ser editável futuramente)
          clientPhone:    selectedClient?.phone ?? undefined,
          allowOverlap,
        })

        setPreview(null)
        setSuccess(true)
        setPendingOverlap(false)
        // Cross-day: leva a grade pra data (possivelmente nova) do booking,
        // pra o card remarcado ficar visível ao fechar.
        setTimeout(() => {
          setSelectedDate(date.toDate())
          onDateChange?.(date.toDate())
          onClose()
        }, 1400)
      } else {
        // ── MODO CREATE: POST /bookings/confirm (múltiplos serviços) ────────
        // Se há mais de 1 serviço, gera um groupId comum pra vinculá-los
        // (cada serviço continua um booking/card independente na grade,
        //  mas o BookingViewPanel os exibe juntos estilo Booksy).
        if (addToGroupRefId) {
          // ── EDITOR DE GRUPO: diff entre existentes e novos ──────────────
          // Em SÉRIE (não Promise.all): novos via add-to-group precisam que a
          // 1ª chamada gere o groupId; as próximas reusam. PATCH dos alterados.
          const snap = snapshotRef.current

          /* @eligi:group-remove - a lixeira so filtrava o array local: o
             booking removido nunca chegava ao servidor e voltava no refetch.
             O snapshot ja tem os bookingId que existiam ao abrir; o que nao
             sobrou em `items` foi removido pelo usuario.

             ANTES dos PATCH/POST de proposito: `removeItem` chama
             `recomputeFrom` e os servicos seguintes avancam pro horario que
             vagou - patchar primeiro colidiria com um booking ainda vivo
             (409) justo no caso mais comum, remover o do meio.

             Em SERIE, nunca Promise.all (mesma corrida do add-to-group).
             O back recusa sozinho o que nao for CONFIRMED e cancela a Sale
             OPEN linkada, entao nao ha guarda a duplicar aqui. */
          const keptBookingIds = new Set<string>()
          for (const it of items) {
            if (it.bookingId) keptBookingIds.add(it.bookingId)
          }
          const removedBookingIds = Object.keys(snap).filter(id => !keptBookingIds.has(id))
          for (const removedId of removedBookingIds) {
            await api.patch(`/bookings/${removedId}/cancel`)
            // Some do snapshot: salvar duas vezes nao tenta cancelar de novo
            // (o back recusaria por status != CONFIRMED e viraria erro na tela).
            delete snap[removedId]
          }

          for (const it of items) {
            const startAt = dayjs.tz(`${dateStr} ${it.startTime}`, 'America/Sao_Paulo').toISOString()
            const endAt   = it.endTime ? dayjs.tz(`${dateStr} ${it.endTime}`, 'America/Sao_Paulo').toISOString() : undefined

            if (it.bookingId) {
              // Item EXISTENTE: só faz PATCH se algo mudou (serviço/horário/prof).
              const orig = snap[it.bookingId]
              const curClientId  = selectedClient?.id ?? null
              const clienteMudou = originalClientIdRef.current !== curClientId
              const mudou = !orig
                || orig.serviceId !== it.service.id
                || orig.startTime !== it.startTime
                || orig.endTime   !== it.endTime   // @eligi:fim-diff — roleta do FIM
                || orig.profId    !== it.profId
                || orig.dateStr   !== dateStr
                || clienteMudou                    // troca de cliente do grupo também dispara
              if (mudou) {
                await api.patch(`/bookings/${it.bookingId}`, {
                  serviceId:      it.service.id,
                  professionalId: it.profId || null,
                  startAt,
                  endAt,
                  clientId:       curClientId,               // linka/desvincula o cliente
                  clientName:     selectedClient?.name ?? 'Avulso',
                  clientPhone:    selectedClient?.phone ?? undefined,
                  allowOverlap,
                })
              }
            } else {
              // Item NOVO: adiciona ao grupo do ref.
              await api.post(`/bookings/${addToGroupRefId}/add-to-group`, {
                serviceId:      it.service.id,
                professionalId: it.profId || null,
                startAt,
                endAt,
                allowOverlap,
              })
            }
          }
        } else {
          // ── MODO CREATE normal: POST /bookings/confirm (múltiplos serviços) ──
          const groupId = items.length > 1
            ? (crypto.randomUUID?.() ?? `grp_${Date.now()}_${Math.random().toString(36).slice(2)}`)
            : undefined

          await Promise.all(items.map(it => {
            const startAt = dayjs.tz(`${dateStr} ${it.startTime}`, 'America/Sao_Paulo').toISOString()
            const endAt   = it.endTime ? dayjs.tz(`${dateStr} ${it.endTime}`, 'America/Sao_Paulo').toISOString() : undefined
            return api.post('/bookings/confirm', {
              clientId:       selectedClient?.id ?? null,
              clientName:     selectedClient?.name ?? 'Avulso',
              clientPhone:    selectedClient?.phone ?? '',
              professionalId: it.profId,
              serviceId:      it.service.id,
              startAt,
              endAt,
              allowOverlap,
              groupId,
              internalNote:   internalNote.trim() || undefined, // @eligi:booking-note-scp-send
            })
          }))
        }

        setPreview(null)
        setSuccess(true)
        setPendingOverlap(false)
        setTimeout(() => onClose(), 1400)
      }
    } catch (e: unknown) {
      const status = (e as {response?:{status?:number}})?.response?.status
      const code   = (e as {response?:{data?:{code?:string}}})?.response?.data?.code
      if (status === 409 || code === 'BOOKING_CONFLICT') {
        setPendingOverlap(true)
      } else {
        const msg = (e as {response?:{data?:{error?:string}}})?.response?.data?.error
        setError(msg ?? (isEdit ? 'Erro ao atualizar agendamento' : 'Erro ao salvar agendamento'))
      }
    } finally { setSaving(false) }
  }

  const isDisabled = !firstItem?.service || saving || success || loadingBooking

  /* @eligi:series-scp-flow
     Repetir so no agendamento NOVO de 1 servico (v1): editar, adicionar ao
     grupo e grupo com varios servicos ficam de fora — serie de grupo
     multiplicaria o risco do groupId. Com Repetir ligado, SALVAR vira
     'revisar datas': a previa mostra cada data e so ela grava. */
  const canRepeat     = !isEdit && !addToGroupRefId
  const repeatBlocked = items.length > 1 ? 'Disponível para agendamento de um serviço' : null
  const repeatOn      = canRepeat && repeat.enabled && !repeatBlocked
  const firstDateStr  = date.format('YYYY-MM-DD')
  const seriesRequestJson = repeatOn && firstItem?.service
    ? JSON.stringify({
        serviceId:      firstItem.service.id,
        professionalId: firstItem.profId,
        clientId:       selectedClient?.id ?? null,
        clientName:     selectedClient?.name ?? '',
        clientPhone:    selectedClient?.phone ?? '',
        startAt:        dayjs.tz(`${firstDateStr} ${firstItem.startTime}`, 'America/Sao_Paulo').toISOString(),
        endAt:          firstItem.endTime ? dayjs.tz(`${firstDateStr} ${firstItem.endTime}`, 'America/Sao_Paulo').toISOString() : null,
        intervalWeeks:  repeat.intervalWeeks,
        internalNote:   internalNote.trim() || null, // @eligi:booking-note-scp-series
        ...(repeat.endMode === 'count' ? { count: repeat.count } : { untilDate: repeat.untilDate }),
      })
    : ''

  function openSeries() {
    if (!firstItem?.service) { setError('Selecione o serviço'); return }
    if (!selectedClient) { setError('Escolha o cliente para repetir o agendamento.'); return }
    if (!firstItem.profId) { setError('Escolha o funcionário para repetir o agendamento.'); return }
    const problem = repeatProblem(repeat, firstDateStr)
    if (problem) { setError(problem); return }
    setError(null)
    setShowSeries(true)
  }

  function handleSeriesDone(r: SeriesCreated) {
    void r
    setShowSeries(false)
    setPreview(null)
    setSuccess(true)
    setTimeout(() => onClose(), 1400)
  }
  const dateLabel  = date.format('ddd, DD [de] MMM').replace(/^\w/,c=>c.toUpperCase())

  if (!open || typeof document === 'undefined') return null

  const panelStyle = isMobile ? {
    position:'fixed' as const, left:0, right:0, bottom:'calc(64px + env(safe-area-inset-bottom, 0px))', top:'104px',
    background:'#f8f8fa', // @eligi:scp-c-surface
    borderRadius:`${radius['2xl']}px ${radius['2xl']}px 0 0`,
    boxShadow:'0 -8px 40px rgba(0,0,0,0.18)', zIndex:9995,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetUp 0.32s cubic-bezier(0.34,1.2,0.64,1)',
  } : {
    position:'fixed' as const, top:0, right:0, bottom:0, width:'var(--cp-w,460px)' as unknown as number, maxWidth:'100vw',
    background:'#f8f8fa',
    borderLeft:`1px solid ${colors.gray.borderMd}`,
    boxShadow:`-12px 0 40px rgba(0,0,0,0.12)`, zIndex:9995,
    display:'flex', flexDirection:'column' as const, fontFamily:typography.fontFamily,
    animation:'sheetIn 0.24s cubic-bezier(0.25,0.46,0.45,0.94)',
  }

  const panel = (
    <>
      <style>{`
        @keyframes sheetIn{from{transform:translateX(100%)}to{transform:translateX(0)}}
        @keyframes sheetUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes scp-spin{to{transform:rotate(360deg)}}
        @keyframes scp-waRing{0%{box-shadow:0 0 0 0 rgba(37,211,102,0.5)}70%{box-shadow:0 0 0 8px rgba(37,211,102,0)}100%{box-shadow:0 0 0 0 rgba(37,211,102,0)}}
        .scp-wa-pulse{animation:scp-waRing 2.1s ease-out 3}
        .scp-wa:active{transform:scale(0.92)}
        @media(prefers-reduced-motion:reduce){.scp-wa-pulse{animation:none}}
        /* @eligi:scp-c-css — direcao C final: grafite na acao, vermelho so em perigo. */
        .cp-acc{width:100%;display:flex;align-items:center;gap:12;min-height:60px;padding:12px 14px;border-radius:14px;border:1px solid rgba(17,17,20,.1);background:#fff;cursor:pointer;font-family:${typography.fontFamily};transition:border-color ${transitions.fast}}
        .cp-acc:hover{border-color:rgba(17,17,20,.28)}
        .cp-lbl{display:block;font-family:${typography.fontFamilyMono};font-size:11px;font-weight:500;color:#6b6b73;text-transform:uppercase;letter-spacing:.07em;margin-bottom:6px}
        .cp-field{padding:11px 14px;border-radius:14px;border:1px solid rgba(17,17,20,.1);background:#fff;font-family:${typography.fontFamily}}
        .cp-svc{width:100%;min-height:60px;display:flex;align-items:center;gap:10px;justify-content:space-between;padding:11px 14px;border-radius:0;border:none;background:#fff;cursor:pointer;text-align:left;font-family:${typography.fontFamily}}
        .cp-svc:hover{background:#fafafb}
        .cp-prof{padding:7px 14px;border-radius:999px;border:1px solid rgba(17,17,20,.1);background:#fff;font-size:13px;font-weight:500;cursor:pointer;color:#4b4b52;white-space:nowrap}
        .cp-prof.sel{background:#111114;color:#fff;border-color:transparent}
        .cp-discard{height:52px;padding:0 18px;border-radius:14px;border:1px solid rgba(17,17,20,.12);background:#fff;font-size:15px;font-weight:600;cursor:pointer;color:#111114;font-family:${typography.fontFamily}}
        .cp-discard:hover{background:#f5f5f7}
        .cp-save{flex:1;height:52px;border-radius:14px;border:none;background:rgba(17,17,20,.08);font-size:16px;font-weight:600;cursor:not-allowed;color:rgba(17,17,20,.38);display:flex;align-items:center;justify-content:center;gap:8px;font-family:${typography.fontFamily}}
        .cp-save:not(:disabled){background:#111114;color:#fff;cursor:pointer}
        .cp-save:not(:disabled):hover{background:#26262c}
        .cp-note{width:100%;padding:12px 14px;border-radius:14px;border:1px dashed rgba(17,17,20,.22);background:#fff;font-size:16px;line-height:1.45;resize:none;font-family:${typography.fontFamily};color:#111114;box-sizing:border-box;min-height:96px}
        .cp-note:focus{border-style:solid;border-color:#111114;outline:2px solid rgba(17,17,20,.12);outline-offset:1px}
        .cp-prof-sel{width:100%;display:flex;align-items:center;gap:11px;padding:10px 14px;min-height:62px;border-radius:14px;border:1px solid rgba(17,17,20,.1);background:#fff;cursor:pointer;font-family:${typography.fontFamily}}
        .cp-prof-sel:hover{border-color:rgba(17,17,20,.28)}
        .cp-prof-list{border:1px solid rgba(17,17,20,.1);border-radius:14px;overflow:hidden;background:#fff}
        .cp-prof-row{width:100%;display:flex;align-items:center;gap:11px;padding:10px 14px;min-height:56px;border:none;background:#fff;cursor:pointer;font-family:${typography.fontFamily};color:#111114}
        .cp-prof-row+.cp-prof-row{border-top:1px solid rgba(17,17,20,.06)}
        .cp-prof-row:hover{background:#f8f8fa}
        .cp-prof-row.sel{background:#f0f0f3}
        .add-svc-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:0 14px;border-radius:14px;border:1.5px dashed rgba(17,17,20,.2);background:transparent;cursor:pointer;color:#111114;font-size:15px;font-weight:600;font-family:${typography.fontFamily}}
        .add-svc-btn:hover{background:#fff;border-color:rgba(17,17,20,.35)}
        .cp-disp{font-family:${typography.fontFamilyDisplay};font-variant-numeric:tabular-nums}
        /* @eligi:booking-summary-css
           O resumo repete o que esta no formulario ao lado, de proposito:
           conferir antes de salvar e uma leitura diferente de preencher.
           Mas so aparece quando SOBRA espaco. Abaixo de 1280px o painel
           continua com 460px e nada muda. */
        .cp-panel{--cp-w:460px}
        .cp-summary{display:none}
        @media (min-width:1280px){
          .cp-panel{--cp-w:880px}
          .cp-summary{display:block;width:340px;flex-shrink:0;overflow-y:auto;padding:20px 22px;border-left:1px solid rgba(17,17,20,.08);background:#fff}
        }
        .cp-sum-row{display:flex;align-items:flex-start;gap:12px;padding:13px 0;border-bottom:1px solid ${colors.gray.border}}
        .cp-sum-row:last-of-type{border-bottom:none}
        .cp-sum-k{font-family:${typography.fontFamilyMono};font-size:11px;font-weight:500;letter-spacing:.07em;text-transform:uppercase;color:#6b6b73;width:84px;flex-shrink:0;padding-top:3px}
        .cp-sum-v{flex:1;min-width:0;font-size:16px;font-weight:700;letter-spacing:-.02em;color:${colors.gray[900]}}
        .cp-sum-v small{display:block;font-size:13px;font-weight:500;color:${colors.gray.dimText};margin-top:2px;letter-spacing:0}
        .cp-sum-v.none{color:${colors.gray.dimTextLight};font-weight:600}
        .cp-seg-btn{flex:1;min-height:40px;padding:8px 6px;border-radius:10px;border:1px solid rgba(17,17,20,.1);background:#fff;font-size:13px;font-weight:600;cursor:pointer;color:${colors.gray[700]};transition:all ${transitions.fast};font-family:${typography.fontFamily};white-space:nowrap;display:flex;align-items:center;justify-content:center;gap:4px}
        .cp-seg-btn.sel{background:#111114;color:#fff;border-color:transparent}
      `}</style>

      {showSvcSheet && (
        <ServiceSheet
          services={services} selected={addingSvcIdx >= 0 ? (items[addingSvcIdx]?.service ?? null) : null}
          loading={servicesLoad}
          onSelect={handleServiceSelect}
          onClose={()=>setShowSvcSheet(false)}
        />
      )}
      {showClientSheet && (
        <ClientSearchSheet
          selected={selectedClient}
          onSelect={c=>{setSelectedClient(c);setShowClientSheet(false)}}
          onClose={()=>setShowClientSheet(false)}
          onCreateNew={(prefillName)=>{setClientPrefill(prefillName ?? '');setShowCreateClient(true)}}
        />
      )}
      {showCreateClient && (
        <CreateClientSheet
          prefillName={clientPrefill}
          onCreated={c=>{setSelectedClient(c);setShowCreateClient(false)}}
          onClose={()=>setShowCreateClient(false)}
        />
      )}
      {showDatePicker && (
        <DatePickerModal
          date={date}
          onSelect={handleDateSelect}
          onClose={()=>setShowDatePicker(false)}
          isMobile={isMobile}
        />
      )}

      {pendingOverlap && (
        <ConfirmModal
          title={'Já existe um agendamento\nnesse horário. Confirmar mesmo assim?'}
          confirmLabel="Confirmar sobreposição"
          onConfirm={() => { setPendingOverlap(false); handleSave(true, true) /* @eligi:vac-fe-scp-overlap */ }}
          onCancel={() => setPendingOverlap(false)}
          isMobile={isMobile}
        />
      )}

      {pendingVacation && ( /* @eligi:vac-fe-scp-modal */
        <ConfirmModal
          title={`${pendingVacation}\nEncaixar mesmo assim?`}
          confirmLabel="Encaixar mesmo assim"
          onConfirm={() => { setPendingVacation(null); handleSave(false, true) }}
          onCancel={() => setPendingVacation(null)}
          isMobile={isMobile}
        />
      )}

      {showSeries && seriesRequestJson && ( /* @eligi:series-scp-sheet */
        <SeriesPreviewSheet
          requestJson={seriesRequestJson}
          isMobile={isMobile}
          onClose={() => setShowSeries(false)}
          onDone={handleSeriesDone}
        />
      )}

      <div onClick={onClose} style={{position:'fixed',inset:0,zIndex:9994,background:colors.background.overlay}}/>

      <div className="cp-panel" style={panelStyle}>
        {isMobile && <div style={{display:'flex',justifyContent:'center',padding:'10px 0 4px',flexShrink:0}}><div style={{width:40,height:4,borderRadius:2,background:'rgba(0,0,0,0.12)'}}/></div>}

        {/* Header — @eligi:scp-c-header */}
        <div style={{flexShrink:0,padding:'8px 16px 0'}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <div style={{flex:1,minWidth:0}}>
              <div className="cp-lbl" style={{margin:0}}>{isEdit ? 'Editar agendamento' : addToGroupRefId ? 'Somar serviço' : 'Novo agendamento'}</div>
              <h2 className="cp-disp" style={{margin:0,fontSize:22,fontWeight:600,letterSpacing:'-0.03em',color:'#111114',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>
                {dateLabel}{firstItem?.startTime ? ` · ${firstItem.startTime}` : ''}
              </h2>
            </div>
            <button onClick={onClose} aria-label="Fechar" style={{width:44,height:44,borderRadius:12,border:'none',background:'#f0f0f3',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
              <X size={18} color="#111114" strokeWidth={2.2}/>
            </button>
          </div>

          {/* Seleção de cliente */}
          <div style={{display:'flex',alignItems:'center',gap:12,margin:'12px 0 4px',padding:'10px 12px',background:'#fff',borderRadius:16,boxShadow:'inset 0 0 0 1px rgba(17,17,20,.08)'}}>
            <button onClick={()=>setShowClientSheet(true)} style={{flex:1,minWidth:0,display:'flex',alignItems:'center',gap:12,border:'none',background:'transparent',cursor:'pointer',textAlign:'left',padding:0}}>
              <div style={{width:44,height:44,borderRadius:12,border:`1.5px dashed ${selectedClient?'transparent':'rgba(17,17,20,.2)'}`,background:selectedClient?(photoBackground(selectedClient.avatarUrl) ?? '#ece9f6'):'#f8f8fa',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:15,fontWeight:600,fontFamily:typography.fontFamilyDisplay,color:selectedClient?'#4b3f8a':'#6b6b73'}}>
                {selectedClient ? (photoBackground(selectedClient.avatarUrl) ? null : getInitials(selectedClient.name)) : <User size={16} color={colors.gray.dimText} strokeWidth={1.8}/>}
              </div>
              <div style={{flex:1,minWidth:0}}>
                {selectedClient ? (
                  <>
                    <div style={{fontSize:16,fontWeight:600,color:'#111114',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{selectedClient.name}</div>
                    {selectedClient.phone&&<div style={{fontSize:13.5,color:colors.gray.dimText,marginTop:1}}>{fmtPhone(selectedClient.phone)}</div>}
                  </>
                ) : (
                  <>
                      <div style={{fontSize:16,fontWeight:600,color:'#111114'}}>Cliente</div>
                      <div style={{fontSize:13.5,color:colors.gray.dimText,marginTop:1}}>Buscar, cadastrar ou deixar como chegada</div>
                    </>
                )}
              </div>
            </button>
            {selectedClient?.phone && (
              <a
                href={waLink(selectedClient.phone)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e)=>e.stopPropagation()}
                aria-label="Abrir conversa no WhatsApp"
                className="scp-wa scp-wa-pulse"
                style={{width:44,height:44,borderRadius:12,background:'#fff',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',border:'1px solid rgba(17,17,20,.1)',color:'#1ebe5a',textDecoration:'none',WebkitTapHighlightColor:'transparent'}}
              >
                <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm5.8 14.06c-.25.69-1.45 1.32-1.99 1.4-.51.08-1.16.11-1.87-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.3-5.09-4.5-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.59-.37.79-.37.2 0 .39 0 .57.01.18.01.43-.07.67.51.25.6.84 2.07.91 2.22.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.31.4-.45.53-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.37 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.71.81 2 .96.3.15.5.22.57.35.07.12.07.72-.18 1.41Z"/></svg>
              </a>
            )}
            <button onClick={()=>setShowClientSheet(true)} aria-label={selectedClient ? 'Trocar cliente' : 'Escolher cliente'} style={{height:44,minWidth:44,padding:'0 12px',borderRadius:12,border:'none',background:'#f0f0f3',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:13,fontWeight:600,color:'#111114',fontFamily:typography.fontFamily}}>
              {selectedClient ? 'Trocar' : <Plus size={16} color="#111114" strokeWidth={2.4}/>}
            </button>
          </div>

        </div>

        {/* Body */}
        <div style={{flex:1,display:'flex',minHeight:0}}>
        <div style={{flex:1,minWidth:0,overflowY:'auto',padding:'12px 16px 20px'}}>
          {loadingBooking ? (
            <div style={{display:'flex',justifyContent:'center',alignItems:'center',padding:60}}>
              <Loader2 size={26} color="#111114" style={{animation:'scp-spin 0.8s linear infinite'}}/>
            </div>
          ) : (
            <>
              {error && <div style={{marginBottom:12,padding:'9px 12px',borderRadius:radius.sm,background:'rgba(220,38,38,0.06)',border:`1px solid ${colors.red.border}`,color:colors.red.dark,fontSize:13}}>{error}</div>}
              {success && <div style={{marginBottom:12,padding:'9px 12px',borderRadius:radius.sm,background:'rgba(22,163,74,0.06)',border:'1px solid rgba(22,163,74,0.2)',color:'#15803d',fontSize:13,display:'flex',alignItems:'center',gap:6}}><Check size={13}/> {isEdit ? 'Agendamento atualizado!' : 'Agendamento confirmado!'}</div>}

                <div style={{display:'flex',flexDirection:'column',gap:16}}>

                  {/* Data — clicável */}
                  <div>
                    <span className="cp-lbl">Data</span>
                    <button className="cp-field" onClick={()=>setShowDatePicker(true)} style={{width:'100%',minHeight:52,display:'flex',alignItems:'center',justifyContent:'space-between',cursor:'pointer',padding:'0 16px'}}>
                      <div style={{display:'flex',alignItems:'center',gap:8}}>
                        <Calendar size={18} color="#111114" strokeWidth={2}/>
                        <span style={{fontSize:16,fontWeight:600,color:'#111114'}}>{dateLabel}</span>
                      </div>
                      <ChevronDown size={14} color={colors.gray.dimText}/>
                    </button>
                  </div>

                  {/* Aviso de migração de data (editor de grupo) — Fatia 2.
                      Só quando a data selecionada difere da original do grupo. */}
                  {addToGroupRefId && (() => {
                    const origBookingId = items.find(it => it.bookingId)?.bookingId
                    const origDateStr   = origBookingId ? snapshotRef.current[origBookingId]?.dateStr : undefined
                    const curDateStr    = date.format('YYYY-MM-DD')
                    if (!origDateStr || origDateStr === curDateStr) return null
                    const n = items.filter(it => it.bookingId).length
                    const fmt = (s: string) => dayjs(s).format('DD/MMM')
                    return (
                      <div style={{display:'flex',gap:8,alignItems:'flex-start',padding:'9px 12px',borderRadius:radius.sm,background:'rgba(245,158,11,0.10)',border:'1px solid rgba(245,158,11,0.25)'}}>
                        <Calendar size={15} color="#b45309" strokeWidth={2} style={{marginTop:1,flexShrink:0}}/>
                        <span style={{fontSize:13,color:'#92400e',lineHeight:1.5}}>
                          {n} {n === 1 ? 'serviço vai' : 'serviços vão'} migrar de <b style={{fontWeight:700}}>{fmt(origDateStr)}</b> para <b style={{fontWeight:700}}>{fmt(curDateStr)}</b>. Horários preservados.
                        </span>
                      </div>
                    )
                  })()}

                  {/* Serviços */}
                  {items.map((item, idx) => (
                    <div key={idx} style={{borderRadius:16,background:'#fff',boxShadow:'inset 0 0 0 1px rgba(17,17,20,.08)',overflow:'hidden'}}>
                      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',minHeight:44,padding:'0 6px 0 14px',borderBottom:'1px solid rgba(17,17,20,.06)'}}>
                        <span className="cp-lbl" style={{margin:0}}>Serviço{items.length>1?` ${idx+1}`:''}</span>
                        {idx>0&&<button onClick={()=>removeItem(idx)} aria-label="Tirar serviço" style={{width:44,height:44,background:'none',border:'none',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}}><Trash2 size={16} color="#6b6b73"/></button>}
                      </div>

                      {/* Frente 2: relação temporal com o item anterior (só do 2º item em diante) */}
                      {idx > 0 && (
                        <div style={{display:'flex',gap:6,padding:'10px 14px',borderBottom:'1px solid rgba(17,17,20,.06)'}}>
                          <button className={`cp-seg-btn${(item.mode ?? 'after')==='after'?' sel':''}`} onClick={()=>setItemMode(idx,'after')}>↳ Após anterior</button>
                          <button className={`cp-seg-btn${item.mode==='parallel'?' sel':''}`} onClick={()=>setItemMode(idx,'parallel')}>∥ Em paralelo</button>
                        </div>
                      )}

                      <button className={`cp-svc${item.service?' has-value':''}`} style={{borderBottom:'1px solid rgba(17,17,20,.06)'}} onClick={()=>{setAddingSvcIdx(idx);setShowSvcSheet(true)}}>
                        {/* @eligi:scp-c-svc-bar — traco com a cor do servico na agenda */}
                        <span aria-hidden style={{width:4,alignSelf:'stretch',minHeight:36,borderRadius:2,flexShrink:0,background:item.service?.color ?? 'rgba(17,17,20,.12)'}}/>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{fontSize:16,fontWeight:600,color:item.service?'#111114':'#6b6b73'}}>
                            {item.service?item.service.name:'Selecione o serviço'}
                          </div>
                          {item.service&&<div style={{fontSize:13,color:'#4b4b52',marginTop:2,display:'flex',alignItems:'center',gap:5}}>
                            <Clock size={13} strokeWidth={2} color="#6b6b73"/>{item.service.duration}min
                            {item.service.price!=null&&<> · R$ {item.service.price.toFixed(2).replace('.',',')}</>}
                          </div>}
                        </div>
                        <ChevronRight size={18} color="#6b6b73"/>
                      </button>

                      <div data-eligi="booking-times-row" style={{display:'flex',gap:8,alignItems:'flex-start'}}>
                        <div style={{flex:'1 1 0',minWidth:0,padding:'8px 8px'}}>
                          <div className="cp-lbl">Início</div>
                          {/* @eligi:booking-stepper-start */}
                          <TimeStepper
                            value={item.startTime||'09:00'}
                            onChange={v=>updateItemTime(idx,'startTime',v)}
                            label="inicio"
                            step={5}
                            size="md"
                            block
                          />
                        </div>
                        <div style={{flex:'1 1 0',minWidth:0,padding:'8px 8px'}}>
                          <div className="cp-lbl">Fim</div>
                          {/* @eligi:booking-stepper-end */}
                          <TimeStepper
                            value={item.endTime||addMinutes(item.startTime||'09:00', item.service?.duration ?? 30)}
                            onChange={v=>updateItemTime(idx,'endTime',v)}
                            label="fim"
                            step={5}
                            size="md"
                            block
                          />
                          {item.service && (
                            <div style={{fontSize:12,color:colors.gray.dimText,marginTop:6}}>
                              {item.service.duration} min de servico
                            </div>
                          )}
                        </div>
                      </div>

                      {professionals.length > 1 && (
                        <div style={{padding:'12px 14px',borderTop:'1px solid rgba(17,17,20,.06)'}}>
                          {/* @eligi:booking-prof-collapse
                              Fechado ocupa 62px com 3 ou com 12 profissionais. Os chips
                              antigos mostravam so o primeiro nome: dois "Carlos" na
                              equipe viravam dois botoes identicos. */}
                          <div className="cp-lbl" style={{marginBottom:8}}>Profissional</div>
                          {(() => {
                            const avail = getAvailableProfs(professionals, item.service?.id, serviceProfMap)
                            const cur   = avail.find(p => p.id === item.profId) ?? avail[0]
                            const open  = openProfIdx === idx
                            const pick  = (id: string) => {
                              setItems(prev=>{const n=[...prev];n[idx]={...n[idx],profId:id};return n})
                              setOpenProfIdx(null)
                            }
                            if (!open) {
                              return (
                                <button type="button" className="cp-prof-sel" onClick={()=>setOpenProfIdx(idx)}>
                                  <ProfAvatar name={cur?.name ?? '?'} avatarUrl={cur?.avatarUrl} size={40} />
                                  <span style={{flex:1,minWidth:0,textAlign:'left'}}>
                                    <span style={{display:'block',fontSize:16.5,fontWeight:700,letterSpacing:'-0.015em',color:colors.gray[900],whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{cur?.name ?? 'Escolher'}</span>
                                    <span style={{display:'block',fontSize:13,color:colors.gray.dimText,marginTop:1}}>Toque para trocar</span>
                                  </span>
                                  <ChevronDown size={19} color={colors.gray.dimText}/>
                                </button>
                              )
                            }
                            return (
                              <div className="cp-prof-list">
                                {avail.map(p => (
                                  <button key={p.id} type="button" className={`cp-prof-row${item.profId===p.id?' sel':''}`} onClick={()=>pick(p.id)}>
                                    <ProfAvatar name={p.name} avatarUrl={p.avatarUrl} size={36} />
                                    <span style={{flex:1,minWidth:0,textAlign:'left',fontSize:16,fontWeight:item.profId===p.id?700:600,letterSpacing:'-0.01em',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{p.name}</span>
                                    {item.profId===p.id && <Check size={19} color="#111114"/>}
                                  </button>
                                ))}
                              </div>
                            )
                          })()}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Adicionar outro serviço — só em modo create */}
                  {!isEdit && (
                    <button className="add-svc-btn" onClick={()=>{setAddingSvcIdx(-1);setShowSvcSheet(true)}}>
                      <Plus size={16} strokeWidth={2.2}/> Somar serviço
                    </button>
                  )}

                  {canRepeat && ( /* @eligi:series-scp-section */
                    <RepeatSection
                      value={repeat}
                      onChange={setRepeat}
                      firstDate={firstDateStr}
                      startTime={firstItem?.startTime || '09:00'}
                      blockedReason={repeatBlocked}
                    />
                  )}

                  {isEdit && (
                    <div style={{
                      padding: '10px 12px',
                      background: 'rgba(0,0,0,0.03)',
                      border: `1px dashed ${colors.gray.borderMd}`,
                      borderRadius: radius.sm,
                      fontSize: 11,
                      color: colors.gray.dimText,
                      textAlign: 'center',
                      lineHeight: 1.5,
                    }}>
                      ✏️ Modo edição: 1 serviço por agendamento.<br/>
                      Para múltiplos serviços, crie agendamentos separados.
                    </div>
                  )}

                </div>
              
                {/* @eligi:booking-note-scp-field — so a nota interna (a mensagem
                    para o cliente saiu: nunca foi gravada nem enviada). Fica
                    visivel ao criar e ao somar servico ao grupo nao: ali a nota
                    ja e a do atendimento e se edita no detalhe. */}
                {!isEdit && !addToGroupRefId && (
                <div style={{marginTop:18}}>
                  <label htmlFor="cp-note-field" style={{display:'flex',alignItems:'center',gap:6,marginBottom:6,fontFamily:typography.fontFamilyMono,fontSize:11,letterSpacing:'.06em',textTransform:'uppercase',color:'#6b6b73'}}>
                    <Lock size={13} strokeWidth={2} aria-hidden/>
                    Nota · só a equipe vê
                  </label>
                  <textarea id="cp-note-field" className="cp-note" value={internalNote} maxLength={BOOKING_NOTE_MAX}
                    onChange={e=>setInternalNote(e.target.value)}
                    placeholder="Ex.: alergia, preferência, aviso para quem vai atender"/>
                  <div style={{textAlign:'right',fontFamily:typography.fontFamilyMono,fontSize:12,color:'#6b6b73',marginTop:6,fontVariantNumeric:'tabular-nums'}}>
                    {internalNote.trim().length}/{BOOKING_NOTE_MAX}
                  </div>
                </div>
                )}
            </>
          )}
        </div>

        <aside className="cp-summary">
          <div className="cp-lbl">Resumo</div>
          <div className="cp-sum-row">
            <span className="cp-sum-k">Cliente</span>
            {selectedClient ? (
              <span className="cp-sum-v">{selectedClient.name}
                {selectedClient.phone && <small>{fmtPhone(selectedClient.phone)}</small>}
              </span>
            ) : (
              <span className="cp-sum-v none">Chegada<small>Sem cadastro</small></span>
            )}
          </div>
          <div className="cp-sum-row">
            <span className="cp-sum-k">Quando</span>
            <span className="cp-sum-v">{dateLabel}
              {firstItem?.startTime && (
                <small>{firstItem.startTime}
                  {firstItem.endTime ? ` as ${firstItem.endTime}` : ''}
                </small>
              )}
            </span>
          </div>
          <div className="cp-sum-row">
            <span className="cp-sum-k">Serviços</span>
            {items.some(it => it.service) ? (
              <span className="cp-sum-v">
                {items.filter(it => it.service).map((it, i) => (
                  <span key={i} style={{display:'block',marginTop:i?8:0}}>
                    {it.service.name}
                    <small>
                      {professionals.find(p => p.id === it.profId)?.name ?? 'Sem profissional'}
                      {it.service.price != null && ` \u00b7 R$ ${it.service.price.toFixed(2).replace('.',',')}`}
                    </small>
                  </span>
                ))}
              </span>
            ) : (
              <span className="cp-sum-v none">Nenhum ainda</span>
            )}
          </div>
          <div style={{marginTop:16,paddingTop:16,borderTop:'1px solid rgba(17,17,20,.12)'}}>
            <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:10}}>
              <span style={{fontSize:14,fontWeight:700,color:colors.gray[900]}}>Total</span>
              <span className="cp-disp" style={{fontSize:26,fontWeight:600,letterSpacing:'-0.03em',color:'#111114'}}>R$ {total.toFixed(2).replace('.',',')}</span>
            </div>
            <p style={{margin:'8px 0 0',fontSize:13,color:colors.gray.dimText,lineHeight:1.5}}>
              {isDisabled ? 'Escolha um servico para liberar o salvamento.' : 'Cobranca no caixa, ao finalizar o atendimento.'}
            </p>
          </div>
        </aside>
        </div>

        {/* Footer */}
        <div style={{padding:'12px 16px 16px',borderTop:'1px solid rgba(17,17,20,.08)',flexShrink:0,background:'#fff'}}>
          {/* @eligi:booking-total-unico
              O rodape imprimia a variavel `total` duas vezes, com rotulos
              diferentes. Enquanto nao existir pagamento parcial neste painel,
              o segundo numero e ruido. */}
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:12,gap:12}}>
            <div className="cp-lbl" style={{margin:0}}>Total</div>
            <div className="cp-disp" style={{fontSize:26,fontWeight:600,color:'#111114',letterSpacing:'-0.03em'}}>R$ {Math.floor(total).toLocaleString('pt-BR')}<span style={{fontSize:15,color:'#6b6b73'}}>,{total.toFixed(2).split('.')[1]}</span></div>
          </div>
          {/* @eligi:club-aberto-scp-aviso — so avisa; o balcao decide */}
          {clubOpenWarn && clubOpen && (
            <div role="status" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10, padding: '10px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45, color: '#b45309', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.30)' }}>
              <TriangleAlert size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <b>{selectedClient?.name?.split(' ')[0] ?? 'Este membro'}</b> já tem {clubOpen.open} de {clubOpen.limit} agendamento{clubOpen.limit > 1 ? 's' : ''} do clube em aberto
                {clubOpen.nextAt ? ` (${dayjs(clubOpen.nextAt).tz('America/Sao_Paulo').format('DD/MM, HH:mm')})` : ''}. Você pode marcar mesmo assim.
              </span>
            </div>
          )}
          <div style={{display:'flex',gap:8}}>
            <button className="cp-discard" onClick={onClose}>Descartar</button>
            <button className="cp-save" disabled={isDisabled} onClick={()=>(repeatOn ? openSeries() : handleSave(false)) /* @eligi:series-scp-save */} style={success?{background:'#15803d',color:'#fff'}:undefined}>
              {success ? <><Check size={18} strokeWidth={2.4}/>{isEdit ? 'Atualizado' : repeatOn ? 'Série criada' /* @eligi:series-scp-done */ : 'Agendado'}</>
              : saving ? <><Loader2 size={18} style={{animation:'scp-spin 0.8s linear infinite'}}/>Salvando…</>
              : (isEdit ? 'Atualizar' : repeatOn ? 'Revisar datas' : <><Check size={18} strokeWidth={2.4}/>Agendar</>) /* @eligi:series-scp-label */}
            </button>
          </div>
        </div>
      </div>
    </>
  )

  return createPortal(panel, document.body)
}
