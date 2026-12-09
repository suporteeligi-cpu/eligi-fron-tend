'use client'
// @eligi:fis-confirm — confirmação da central de Notas Fiscais.
// Substitui o window.confirm (proibido no painel: no app de celular ele some
// ou trava). Clara, por portal no body, Esc fecha, foco no botão principal.
// Botão: preto (ação neutra) ou verde (algo bom). Nunca vermelho.

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { btnDark, btnGood, btnLight, font } from '../ui'

interface Props {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  tone?: 'dark' | 'good'
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function FisConfirm({ open, title, children, confirmLabel, tone = 'dark', busy, onConfirm, onCancel }: Props) {
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        background: 'rgba(17,17,20,0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          background: '#fff',
          borderRadius: 20,
          padding: '22px 20px 18px',
          boxShadow: '0 24px 60px rgba(17,17,20,0.22)',
          zIndex: 9999,
        }}
      >
        <div style={{ fontFamily: font.display, fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em', color: '#111114' }}>
          {title}
        </div>
        {children && <div style={{ fontSize: 14, color: '#4b4b52', lineHeight: 1.5, marginTop: 8 }}>{children}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button type="button" onClick={onCancel} style={{ ...btnLight, flex: 1 }}>
            Cancelar
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            style={{ ...(tone === 'good' ? btnGood : btnDark), flex: 1, opacity: busy ? 0.6 : 1 }}
          >
            {busy ? 'Aguarde…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
