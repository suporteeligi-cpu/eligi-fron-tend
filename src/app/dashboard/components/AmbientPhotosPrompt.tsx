'use client'
// src/app/dashboard/components/AmbientPhotosPrompt.tsx
//
// @eligi:ambient-prompt — aviso "Mostre seu espaco" (padrao de fotos, dez/2026).
// So o dono, na Visao geral, quando o negocio ainda nao tem foto do espaco.
// "Depois" ou ir adicionar: volta em 7 dias, no maximo 3 vezes (guardado no
// aparelho, por conta). Nunca abre por cima de outra janela (ex.: anuncio).

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { Camera, X } from 'lucide-react'
import api from '@/shared/lib/apiClient'

const KEY = 'eligi:ambient-prompt:'
const MAX_TIMES = 3
const AGAIN_MS = 7 * 24 * 60 * 60 * 1000
const DELAY_MS = 2500

type Seen = { count: number; last: number }

function readSeen(userId: string): Seen {
  try {
    const raw = window.localStorage.getItem(KEY + userId)
    const v = raw ? (JSON.parse(raw) as Partial<Seen>) : null
    return { count: Number(v?.count) || 0, last: Number(v?.last) || 0 }
  } catch {
    return { count: 0, last: 0 }
  }
}

function markSeen(userId: string) {
  try {
    const s = readSeen(userId)
    window.localStorage.setItem(KEY + userId, JSON.stringify({ count: s.count + 1, last: Date.now() }))
  } catch {
    // aparelho sem armazenamento: o aviso volta na proxima visita, sem problema
  }
}

const CSS = `
.amp-drop{ position:fixed; inset:0; z-index:9998; background:rgba(17,17,20,.42); }
.amp{ position:fixed; z-index:9999; left:0; right:0; bottom:0; max-height:86dvh; overflow:auto; background:#fff;
  border-radius:22px 22px 0 0; padding:20px 20px calc(20px + env(safe-area-inset-bottom)); box-shadow:0 -10px 40px rgba(17,17,20,.18);
  animation:ampUp .32s cubic-bezier(.22,1,.36,1) both; }
@media (min-width:768px){ .amp{ left:50%; right:auto; bottom:auto; top:50%; width:440px; border-radius:22px; transform:translate(-50%,-50%); animation:ampIn .26s ease both; } }
@keyframes ampUp{ from{ transform:translateY(24px); opacity:0 } to{ transform:none; opacity:1 } }
@keyframes ampIn{ from{ opacity:0 } to{ opacity:1 } }
@media (prefers-reduced-motion: reduce){ .amp{ animation:none } }
.amp-x{ position:absolute; top:12px; right:12px; width:44px; height:44px; border:0; border-radius:12px; background:transparent; color:#4b4b52; display:flex; align-items:center; justify-content:center; cursor:pointer; }
.amp-ic{ width:48px; height:48px; border-radius:14px; background:#f2f2f5; color:#111114; display:flex; align-items:center; justify-content:center; }
.amp h2{ margin:14px 0 6px; font-family:var(--font-display, inherit); font-size:22px; line-height:1.15; letter-spacing:-.02em; color:#111114; font-weight:700; }
.amp p{ margin:0; font-size:15px; line-height:1.45; color:#4b4b52; }
.amp ul{ margin:14px 0 0; padding:0; list-style:none; display:grid; gap:8px; }
.amp li{ font-size:14px; color:#111114; display:flex; gap:8px; align-items:baseline; }
.amp li b{ font-family:var(--font-mono, monospace); font-size:12px; color:#8a8a93; font-weight:600; }
.amp-go{ margin-top:18px; width:100%; min-height:48px; border:0; border-radius:14px; background:#111114; color:#fff; font-size:15px; font-weight:600; cursor:pointer; }
.amp-later{ margin-top:8px; width:100%; min-height:44px; border:0; border-radius:14px; background:transparent; color:#4b4b52; font-size:15px; font-weight:600; cursor:pointer; }
.amp button:focus-visible{ outline:2px solid #dc2626; outline-offset:2px; }
`

export default function AmbientPhotosPrompt({ userId }: { userId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const seen = readSeen(userId)
    if (seen.count >= MAX_TIMES || Date.now() - seen.last < AGAIN_MS) return
    let vivo = true
    const t = window.setTimeout(() => {
      api.get('/business-settings')
        .then((r) => {
          const photos: unknown = r.data?.data?.ambientPhotos
          // Campo ausente = back antigo: nao pergunta.
          if (!vivo || !Array.isArray(photos) || photos.length > 0) return
          if (document.querySelector('[role="dialog"]')) return
          setOpen(true)
        })
        .catch((e: unknown) => console.warn('[aviso fotos] nao foi possivel ler o perfil', e))
    }, DELAY_MS)
    return () => { vivo = false; window.clearTimeout(t) }
  }, [userId])

  useEffect(() => {
    if (!open) return
    boxRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { markSeen(userId); setOpen(false) } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, userId])

  if (!open) return null

  const later = () => { markSeen(userId); setOpen(false) }
  const go = () => {
    markSeen(userId)
    setOpen(false)
    router.push('/dashboard/configuracoes/empresa?abrir=fotos-espaco')
  }

  return createPortal(
    <>
      <style>{CSS}</style>
      <div className="amp-drop" onClick={later} aria-hidden />
      <div className="amp" role="dialog" aria-modal="true" aria-labelledby="amp-t" ref={boxRef} tabIndex={-1}>
        <button type="button" className="amp-x" onClick={later} aria-label="Fechar"><X size={18} /></button>
        <span className="amp-ic" aria-hidden><Camera size={22} /></span>
        <h2 id="amp-t">Mostre seu espaço para quem procura perto</h2>
        <p>Quem acha você no Eligi Cliente vê primeiro a foto do lugar. Sem ela, aparece só o seu logo.</p>
        <ul>
          <li><b>01</b> Fachada ou entrada</li>
          <li><b>02</b> Cadeiras e bancadas</li>
          <li><b>03</b> Recepção ou espera</li>
        </ul>
        <button type="button" className="amp-go" onClick={go}>Adicionar fotos do espaço</button>
        <button type="button" className="amp-later" onClick={later}>Depois</button>
      </div>
    </>,
    document.body,
  )
}
