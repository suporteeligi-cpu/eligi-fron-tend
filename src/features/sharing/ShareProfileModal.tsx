'use client'
// src/features/sharing/ShareProfileModal.tsx
// @eligi:share-c - dez/2026, direcao C "Cartaz" (canvas "Eligi · Compartilhar
// perfil — 3 direções"). O centro e o cartaz A5 pronto para imprimir; ao lado,
// o link e os jeitos de enviar. Botao principal preto, nada vermelho.
// O cartaz da tela e o mesmo PNG que baixa e imprime (sharePoster.ts).

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Check, Download, ExternalLink, Printer, Share2, X, QrCode } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { typography } from '@/shared/theme'
import { appReceivesFiles, sendFileToApp } from '@/shared/utils/appFiles'
import { initialsOf, renderPoster, renderQrOnly } from './sharePoster'

interface Props {
  onClose: () => void
}

const INK = '#111114'
const INK2 = '#4b4b52'
const LINE = 'rgba(17,17,20,.12)'

type Notice = { tone: 'ok' | 'bad'; text: string } | null

function WhatsAppGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2z" />
    </svg>
  )
}

function InstagramGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" />
    </svg>
  )
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      return ok
    } catch { return false }
  }
}

function saveBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 4000)
}

export default function ShareProfileModal({ onClose }: Props) {
  const { user } = useAuth()
  const slug     = user?.businessSlug ?? null
  const name     = user?.businessName?.trim() || 'Seu negócio'
  const shownUrl = slug ? `app.eligi.com.br/${slug}` : ''
  const fullUrl  = slug ? `https://${shownUrl}` : ''
  // Logo vai para dentro de url("..."): so endereco nosso ou imagem embutida, sem aspas.
  const rawLogo  = user?.logoUrl ?? ''
  const safeLogo = /^(https:\/\/|data:image\/)/.test(rawLogo) && !/["'\\()]/.test(rawLogo) ? rawLogo : null

  const [poster, setPoster]   = useState<{ key: string; blob: Blob; src: string } | null>(null)
  const [posterErr, setPosterErr] = useState<string | null>(null)
  const [notice, setNotice]   = useState<Notice>(null)
  const [canShare]  = useState(() => typeof navigator !== 'undefined' && typeof navigator.share === 'function')
  const [inApp]     = useState(() => appReceivesFiles())
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const posterKey   = `${name}|${fullUrl}|${safeLogo ?? ''}`

  // Esc fecha.
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Gera o cartaz uma vez por negocio/link.
  useEffect(() => {
    if (!fullUrl) return
    let alive = true
    let made: string | null = null
    renderPoster({ businessName: name, url: fullUrl, shownUrl, logoUrl: safeLogo })
      .then(blob => {
        if (!alive) return
        made = URL.createObjectURL(blob)
        setPoster({ key: posterKey, blob, src: made })
        setPosterErr(null)
      })
      .catch((e: unknown) => {
        if (!alive) return
        console.error('[share-poster]', e)
        setPosterErr('Não foi possível gerar o cartaz neste navegador.')
      })
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [fullUrl, name, shownUrl, posterKey, safeLogo])

  useEffect(() => () => { if (noticeTimer.current) clearTimeout(noticeTimer.current) }, [])

  const flash = useCallback((n: NonNullable<Notice>, ms = 2500) => {
    setNotice(n)
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setNotice(null), ms)
  }, [])

  const message = `Olá! Agora você agenda seu horário na ${name} pelo celular, a qualquer hora: ${fullUrl}`

  const handleCopy = useCallback(async () => {
    if (!fullUrl) return
    const ok = await copyText(fullUrl)
    flash(ok ? { tone: 'ok', text: 'Link copiado.' } : { tone: 'bad', text: 'Não deu para copiar. Selecione o link e copie.' })
  }, [fullUrl, flash])

  const handleWhatsApp = useCallback(() => {
    if (!fullUrl) return
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
  }, [fullUrl, message])

  const handleInstagram = useCallback(async () => {
    if (!fullUrl) return
    const ok = await copyText(fullUrl)
    flash(ok
      ? { tone: 'ok', text: 'Link copiado. No Instagram, cole na bio ou no adesivo de link do story.' }
      : { tone: 'bad', text: 'Não deu para copiar. Selecione o link e copie.' }, 5000)
  }, [fullUrl, flash])

  const handleShare = useCallback(async () => {
    if (!fullUrl) return
    try {
      await navigator.share({ title: name, text: `Agende seu horário na ${name}:`, url: fullUrl })
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      handleWhatsApp()
    }
  }, [fullUrl, name, handleWhatsApp])

  const currentPoster = poster && poster.key === posterKey ? poster : null

  const handleDownload = useCallback(async () => {
    if (!currentPoster || !slug) return
    const filename = `cartaz-${slug}.png`
    if (inApp && await sendFileToApp(currentPoster.blob, filename, 'share')) return
    saveBlob(currentPoster.blob, filename)
  }, [currentPoster, slug, inApp])

  const handlePrint = useCallback(() => {
    if (!currentPoster) return
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'
    frame.srcdoc = `<!doctype html><html><head><style>@page{size:A5;margin:0}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style></head><body><img src="${currentPoster.src}" alt=""></body></html>`
    frame.onload = () => {
      const w = frame.contentWindow
      const img = frame.contentDocument?.querySelector('img')
      const go = () => {
        try { w?.focus(); w?.print() } catch { flash({ tone: 'bad', text: 'Não deu para abrir a impressão. Baixe o cartaz e imprima.' }) }
        setTimeout(() => frame.remove(), 60_000)
      }
      if (img && !img.complete) img.onload = go
      else go()
    }
    document.body.appendChild(frame)
  }, [currentPoster, flash])

  const handleQrOnly = useCallback(async () => {
    if (!fullUrl || !slug) return
    try {
      const blob = await renderQrOnly(fullUrl)
      const filename = `qrcode-${slug}.png`
      if (inApp && await sendFileToApp(blob, filename, 'share')) return
      saveBlob(blob, filename)
    } catch (e: unknown) {
      console.error('[share-qr]', e)
      flash({ tone: 'bad', text: 'Não foi possível gerar o QR.' })
    }
  }, [fullUrl, slug, inApp, flash])

  if (typeof document === 'undefined') return null

  const modal = (
    <div className="spm-root">
      <style>{`
        .spm-root{font-family:${typography.fontFamily};color:${INK}}
        .spm-veil{position:fixed;inset:0;background:rgba(17,17,20,.42);z-index:9998;animation:spmFade .18s ease}
        .spm-box{position:fixed;z-index:9999;background:#fff;display:flex;flex-direction:column;
          left:50%;top:50%;transform:translate(-50%,-50%);width:820px;max-width:calc(100vw - 32px);max-height:calc(100dvh - 48px);
          border-radius:24px;box-shadow:0 24px 80px rgba(0,0,0,.25);animation:spmIn .22s cubic-bezier(.34,1.4,.64,1)}
        .spm-body{overflow-y:auto;padding:18px 24px 24px;display:grid;grid-template-columns:300px minmax(0,1fr);gap:28px;align-items:start}
        .spm-poster{display:flex;flex-direction:column;gap:12px;align-items:center;padding:20px;border-radius:20px;background:#f5f5f7}
        .spm-sheet{width:240px;aspect-ratio:148/210;border-radius:12px;background:#fff;border:1px solid rgba(17,17,20,.08);box-shadow:0 10px 30px rgba(0,0,0,.12);overflow:hidden;display:flex;align-items:center;justify-content:center}
                .spm-col{display:flex;flex-direction:column;gap:14px;min-width:0}
        .spm-lbl{font-family:var(--font-eligi-mono),ui-monospace,monospace;font-size:11px;letter-spacing:.08em;color:${INK2};text-transform:uppercase}
        .spm-btn{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;padding:0 16px;border-radius:14px;border:1px solid ${LINE};background:#fff;color:${INK};font-size:15px;font-weight:600;font-family:inherit;cursor:pointer;transition:background .15s}
        .spm-btn:hover:not(:disabled){background:#f2f2f4}
        .spm-btn:disabled{opacity:.45;cursor:not-allowed}
        .spm-dark{border:none;background:${INK};color:#fff;height:52px;font-size:16px;font-weight:700}
        .spm-dark:hover:not(:disabled){background:#2a2a30}
        .spm-close{width:40px;height:40px;flex:none;border-radius:20px;border:1px solid ${LINE};background:#fff;color:${INK};display:flex;align-items:center;justify-content:center;cursor:pointer}
        .spm-close:hover{background:#f2f2f4}
        .spm-root :where(span,p){color:inherit}
        .spm-link{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:14px;font-weight:600;color:${INK};text-decoration:none}
        .spm-link:hover{text-decoration:underline}
        .spm-share-m{display:none}
        .spm-only-m{display:none}
        @keyframes spmFade{from{opacity:0}to{opacity:1}}
        @keyframes spmIn{from{opacity:0;transform:translate(-50%,-50%) scale(.96)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}
        @keyframes spmUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes spmPulse{0%,100%{opacity:.55}50%{opacity:1}}
        @media (max-width:767px){
          .spm-box{left:0;right:0;top:auto;bottom:0;transform:none;width:auto;max-width:none;max-height:92dvh;border-radius:24px 24px 0 0;animation:spmUp .26s cubic-bezier(.34,1.2,.64,1)}
          .spm-body{grid-template-columns:minmax(0,1fr);gap:14px;padding:14px 20px calc(24px + env(safe-area-inset-bottom))}
          .spm-sheet{width:200px}
          .spm-poster{padding:16px}
          .spm-share-m{display:flex}
          .spm-hide-m{display:none}
          .spm-only-m{display:inline}
        }
        @media (prefers-reduced-motion:reduce){.spm-veil,.spm-box{animation:none}}
      `}</style>

      <div className="spm-veil" onClick={onClose} />
      <div className="spm-box" role="dialog" aria-modal="true" aria-labelledby="spm-title">
        <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:12, padding:'20px 24px 0' }}>
          <div style={{ display:'flex', flexDirection:'column', gap:4, minWidth:0 }}>
            <h2 id="spm-title" style={{ margin:0, fontFamily:typography.fontFamilyDisplay, fontSize:24, fontWeight:700, letterSpacing:'-0.03em' }}>Compartilhar perfil</h2>
            <p style={{ margin:0, fontSize:14, color:INK2 }}>Quem abre o link ou lê o QR agenda direto com você.</p>
          </div>
          <button type="button" className="spm-close" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>

        {!slug ? (
          <div style={{ padding:'24px', fontSize:15, color:INK2 }}>Seu link ainda não está pronto. Termine o cadastro do negócio e volte aqui.</div>
        ) : (
          <div className="spm-body">
            {/* Cartaz */}
            <div className="spm-poster">
              <div className="spm-sheet">
                {currentPoster
                  ? <span role="img" aria-label={`Cartaz com o QR Code do link de agendamento da ${name}`} style={{ width:'100%', height:'100%', backgroundImage:`url("${currentPoster.src}")`, backgroundSize:'contain', backgroundRepeat:'no-repeat', backgroundPosition:'center' }} />
                  : posterErr
                    ? <span style={{ padding:16, fontSize:13, color:INK2, textAlign:'center' }}>{posterErr}</span>
                    : <span aria-label="Gerando o cartaz" style={{ width:'60%', aspectRatio:'1', borderRadius:12, background:'#ececf0', animation:'spmPulse 1.2s ease-in-out infinite' }} />}
              </div>
              <div style={{ display:'flex', gap:8, width:'100%' }}>
                {!inApp && (
                  <button type="button" className="spm-btn spm-hide-m" style={{ flex:1, height:44 }} onClick={handlePrint} disabled={!currentPoster}>
                    <Printer size={18} aria-hidden /> Imprimir
                  </button>
                )}
                <button type="button" className="spm-btn" style={{ flex:1, height:44 }} onClick={handleDownload} disabled={!currentPoster}>
                  <Download size={18} aria-hidden /> <span style={{ whiteSpace:'nowrap' }}>Baixar<span className={inApp ? undefined : 'spm-only-m'}> cartaz</span></span>
                </button>
              </div>
              <button type="button" className="spm-link" onClick={handleQrOnly} style={{ background:'none', border:'none', cursor:'pointer', padding:0, fontFamily:'inherit' }}>
                <QrCode size={16} aria-hidden /> Baixar só o QR
              </button>
            </div>

            {/* Link e envio */}
            <div className="spm-col">
              <span className="spm-lbl">Seu link</span>
              <div style={{ display:'flex', flexDirection:'column', gap:12, padding:16, borderRadius:18, background:'#f5f5f7', border:'1px solid rgba(17,17,20,.07)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:12, minWidth:0 }}>
                  {safeLogo
                    ? <span aria-hidden style={{ width:44, height:44, flex:'none', borderRadius:14, backgroundImage:`url("${safeLogo}")`, backgroundSize:'cover', backgroundPosition:'center', border:'1px solid rgba(17,17,20,.08)' }} />
                    : <span aria-hidden style={{ width:44, height:44, flex:'none', borderRadius:14, background:INK, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:typography.fontFamilyDisplay, fontWeight:700, fontSize:16 }}>{initialsOf(name)}</span>}
                  <span style={{ fontSize:15, fontWeight:700, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{name}</span>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:10, padding:'6px 6px 6px 14px', borderRadius:14, background:'#fff', border:'1px solid rgba(17,17,20,.1)', minWidth:0 }}>
                  <span style={{ flex:1, minWidth:0, fontFamily:typography.fontFamilyDisplay, fontSize:18, fontWeight:700, letterSpacing:'-0.02em', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', userSelect:'all' }}>{shownUrl}</span>
                  <button type="button" className="spm-btn" style={{ height:44, flex:'none' }} onClick={handleCopy}>
                    <Copy size={18} aria-hidden /> Copiar
                  </button>
                </div>
              </div>

              <span className="spm-lbl">Enviar</span>
              {canShare && (
                <button type="button" className="spm-btn spm-dark spm-share-m" onClick={handleShare}>
                  <Share2 size={20} aria-hidden /> Compartilhar link
                </button>
              )}
              <button type="button" className={`spm-btn ${canShare ? 'spm-hide-m' : ''} spm-dark`} onClick={handleWhatsApp}>
                <WhatsAppGlyph /> Enviar no WhatsApp
              </button>
              <div style={{ display:'grid', gridTemplateColumns: canShare ? 'repeat(2,minmax(0,1fr))' : 'minmax(0,1fr)', gap:10 }}>
                <button type="button" className="spm-btn" onClick={handleInstagram}>
                  <InstagramGlyph /> Instagram
                </button>
                {canShare && (
                  <>
                    <button type="button" className="spm-btn spm-hide-m" onClick={handleShare}>
                      <Share2 size={18} aria-hidden /> Mais opções
                    </button>
                    <button type="button" className="spm-btn spm-share-m" onClick={handleWhatsApp}>
                      <WhatsAppGlyph /> WhatsApp
                    </button>
                  </>
                )}
              </div>

              <div aria-live="polite" style={{ minHeight: notice ? undefined : 0 }}>
                {notice && (
                  <div style={{ display:'flex', alignItems:'flex-start', gap:10, padding:'12px 14px', borderRadius:14, fontSize:14, fontWeight:600, lineHeight:1.4,
                    background: notice.tone === 'ok' ? '#ecfdf5' : '#fef2f2', color: notice.tone === 'ok' ? '#0f6e56' : '#991b1b' }}>
                    {notice.tone === 'ok' && <Check size={16} aria-hidden style={{ flex:'none', marginTop:2 }} />}
                    <span>{notice.text}</span>
                  </div>
                )}
              </div>

              <a className="spm-link" href={fullUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={16} aria-hidden /> Ver como o cliente vê
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  return createPortal(modal, document.body)
}
