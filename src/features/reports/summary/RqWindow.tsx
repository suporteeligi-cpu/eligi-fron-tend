// src/features/reports/summary/RqWindow.tsx
// @eligi:rptf-window - janela dos Relatorios (pergunta e seletor de periodo).
// Portal no <body>: no celular vai da navbar ate a barra de baixo; no computador
// fica centralizada na area de conteudo. Esc fecha; o foco volta para quem abriu.
'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { RQ_CSS } from './rqStyles'

const noop = () => () => {}

export interface WinTab { id: string; label: string }

interface Props {
  title: string
  subtitle?: string
  tabs?: WinTab[]
  tab?: string
  onTab?: (id: string) => void
  onClose: () => void
  footer?: React.ReactNode
  width?: number
  children: React.ReactNode
}

export default function RqWindow({ title, subtitle, tabs, tab, onTab, onClose, footer, width, children }: Props) {
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = prev
      opener?.focus?.()
    }
  }, [])

  function onTabKey(e: React.KeyboardEvent) {
    if (!tabs || !onTab || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return
    const i = tabs.findIndex((t) => t.id === tab)
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]
    onTab(next.id)
    tabsRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next.id}"]`)?.focus()
  }

  if (!mounted) return null
  return createPortal(
    <div className="rqw">
      <style>{RQ_CSS}</style>
      <div className="rqw-scrim" onClick={onClose} aria-hidden />
      <div
        className="rqw-sheet" role="dialog" aria-modal="true" aria-labelledby="rqw-title"
        style={width ? ({ '--rqw-w': `${width}px` } as React.CSSProperties) : undefined}
      >
        <div className="rqw-h">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="rqw-title" className="rqw-t">{title}</h2>
            {subtitle && <div className="rqw-s">{subtitle}</div>}
          </div>
          <button ref={closeRef} type="button" className="rqw-ib" aria-label="Fechar" onClick={onClose}><X size={20} /></button>
        </div>
        {tabs && tabs.length > 1 && (
          <div className="rqw-tabs" role="tablist" aria-label="Seções" ref={tabsRef} onKeyDown={onTabKey}>
            {tabs.map((t) => (
              <button
                key={t.id} type="button" role="tab" data-tab={t.id}
                aria-selected={t.id === tab} tabIndex={t.id === tab ? 0 : -1}
                onClick={() => onTab?.(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className="rqw-body" role={tabs ? 'tabpanel' : undefined} key={tab}>{children}</div>
        {footer && <div className="rqw-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
