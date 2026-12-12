// src/features/sharing/sharePoster.ts
// @eligi:share-poster - cartaz A5 do link de agendamento (direcao C, dez/2026).
// Gerado no navegador: a tela mostra exatamente o PNG que vai ser baixado ou
// impresso. QR com correcao de erro alta (H) para continuar lendo com as
// iniciais do negocio no meio.

import QRCode from 'qrcode'

/** A5 a ~210 dpi: nitido impresso, leve para baixar e mandar no WhatsApp. */
export const POSTER_W = 1240
export const POSTER_H = 1748

/** Modulos do QR (true = quadrado preto). Fonte unica da tela e do cartaz. */
export function qrModules(text: string): { size: number; dark: boolean[] } {
  const q = QRCode.create(text, { errorCorrectionLevel: 'H' })
  const size = q.modules.size
  const dark: boolean[] = []
  for (let i = 0; i < size * size; i++) dark.push(Boolean(q.modules.data[i]))
  return { size, dark }
}

/** "Gil Barber" -> "GB"; "Studio" -> "ST". */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'E'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/** Familia real da fonte do next/font (o nome no CSS e gerado no build). */
function fontFamilyVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v ? `${v}, ${fallback}` : fallback
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, start: number, min: number, family: string, maxW: number): number {
  let size = start
  ctx.font = `${weight} ${size}px ${family}`
  while (size > min && ctx.measureText(text).width > maxW) {
    size -= 2
    ctx.font = `${weight} ${size}px ${family}`
  }
  return size
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export interface PosterInput {
  businessName: string
  /** Logo do negocio (URL nossa ou data:image). Sem logo ou se falhar: iniciais. */
  logoUrl?:     string | null
  url:          string   // https://app.eligi.com.br/<slug>
  shownUrl:     string   // app.eligi.com.br/<slug>
}

/** Desenha o cartaz e devolve o PNG. Lanca se o navegador nao gerar a imagem. */
/** Le o logo como imagem desenhavel. null se nao carregar (rede, CORS, formato). */
async function loadLogo(logoUrl: string | null | undefined): Promise<ImageBitmap | null> {
  if (!logoUrl || !/^(https:\/\/|data:image\/)/.test(logoUrl)) return null
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    const res = await fetch(logoUrl, { mode: 'cors', credentials: 'omit', signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return null
    return await createImageBitmap(blob)
  } catch (e: unknown) {
    console.warn('[share-poster] logo nao carregou, usando iniciais', e)
    return null
  }
}

export async function renderPoster({ businessName, url, shownUrl, logoUrl }: PosterInput): Promise<Blob> {
  const display = fontFamilyVar('--font-eligi-display', 'system-ui, sans-serif')
  const sans    = fontFamilyVar('--font-eligi-sans', 'system-ui, sans-serif')
  const mono    = fontFamilyVar('--font-eligi-mono', 'ui-monospace, monospace')
  try {
    await Promise.all([
      document.fonts.load(`700 80px ${display}`),
      document.fonts.load(`500 40px ${sans}`),
      document.fonts.load(`500 30px ${mono}`),
    ])
  } catch { /* sem a fonte, sai com a do sistema */ }

  const canvas = document.createElement('canvas')
  canvas.width = POSTER_W
  canvas.height = POSTER_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível gerar o cartaz neste navegador.')

  const INK = '#111114'
  const MUTED = '#4b4b52'
  const W = POSTER_W
  const PAD = 110
  const maxW = W - PAD * 2

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, POSTER_H)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // Nome do negocio
  const label = businessName.trim().toUpperCase()
  ctx.fillStyle = MUTED
  ctx.letterSpacing = '6px' // antes de medir: o espacamento conta na largura
  const labelSize = fitFont(ctx, label, 500, 40, 22, mono, maxW)
  ctx.fillText(label, W / 2, PAD + labelSize)
  ctx.letterSpacing = '0px'

  // Titulo
  ctx.fillStyle = INK
  ctx.font = `700 128px ${display}`
  ctx.letterSpacing = '-4px'
  ctx.fillText('Agende pelo', W / 2, PAD + labelSize + 170)
  ctx.fillText('celular', W / 2, PAD + labelSize + 300)
  ctx.letterSpacing = '0px'

  // QR
  const { size, dark } = qrModules(url)
  const qrBox = 760
  const quiet = 40
  const qrX = (W - qrBox) / 2
  const qrY = 600
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = 'rgba(17,17,20,0.12)'
  ctx.lineWidth = 3
  roundRect(ctx, qrX, qrY, qrBox, qrBox, 40)
  ctx.fill(); ctx.stroke()
  const cell = (qrBox - quiet * 2) / size
  ctx.fillStyle = INK
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (dark[r * size + c]) {
        ctx.fillRect(Math.floor(qrX + quiet + c * cell), Math.floor(qrY + quiet + r * cell), Math.ceil(cell), Math.ceil(cell))
      }
    }
  }
  // Logo (ou iniciais) no meio: cabe no que a correcao H recupera.
  const badge = Math.round((qrBox - quiet * 2) * 0.22)
  const bx = W / 2 - badge / 2
  const by = qrY + qrBox / 2 - badge / 2
  ctx.fillStyle = '#ffffff'
  roundRect(ctx, bx - 14, by - 14, badge + 28, badge + 28, 34)
  ctx.fill()
  const logo = await loadLogo(logoUrl)
  if (logo) {
    ctx.save()
    roundRect(ctx, bx, by, badge, badge, 28)
    ctx.clip()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(bx, by, badge, badge)
    // Preenche o quadrado (logo quadrado ou redondo) sem distorcer; cortes so nas sobras.
    const scale = Math.max(badge / logo.width, badge / logo.height)
    const dw = logo.width * scale
    const dh = logo.height * scale
    ctx.drawImage(logo, bx + (badge - dw) / 2, by + (badge - dh) / 2, dw, dh)
    ctx.restore()
    ctx.strokeStyle = 'rgba(17,17,20,0.12)'
    ctx.lineWidth = 3
    roundRect(ctx, bx, by, badge, badge, 28)
    ctx.stroke()
    logo.close()
  } else {
    ctx.fillStyle = INK
    roundRect(ctx, bx, by, badge, badge, 28)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = `700 ${Math.round(badge * 0.42)}px ${display}`
    ctx.textBaseline = 'middle'
    ctx.fillText(initialsOf(businessName), W / 2, by + badge / 2 + 4)
    ctx.textBaseline = 'alphabetic'
  }

  // Rodape
  ctx.fillStyle = MUTED
  ctx.font = `500 40px ${sans}`
  ctx.fillText('Aponte a câmera ou acesse', W / 2, POSTER_H - PAD - 100)
  ctx.fillStyle = INK
  fitFont(ctx, shownUrl, 700, 60, 30, display, maxW)
  ctx.fillText(shownUrl, W / 2, POSTER_H - PAD - 16)

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Não foi possível gerar o cartaz.'))), 'image/png')
  })
}

/** QR sozinho (quadrado, com margem), para quem vai montar a propria arte. */
export async function renderQrOnly(url: string): Promise<Blob> {
  const { size, dark } = qrModules(url)
  const quiet = 4
  const cell = 24
  const px = (size + quiet * 2) * cell
  const canvas = document.createElement('canvas')
  canvas.width = px
  canvas.height = px
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Não foi possível gerar o QR neste navegador.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, px, px)
  ctx.fillStyle = '#111114'
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (dark[r * size + c]) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell)
    }
  }
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Não foi possível gerar o QR.'))), 'image/png')
  })
}
